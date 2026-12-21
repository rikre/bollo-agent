// @vitest-environment node
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyForInvoice, readInvoices, saveTitle } from "./invoice-server";
import { GET as download } from "@/app/api/account/invoices/[id]/file/route";
import { GET as orders } from "@/app/api/account/orders/route";
import { GET as invoices } from "@/app/api/account/invoices/route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getPrisma: () => db }));
vi.mock("@/lib/auth-server", () => ({
  resolveAuthUser: (request: Request) => ({ id: request.headers.get("cookie") }),
}));

// 仅使用显式指定的测试库。每次独立创建用户，清理时按用户隔离。
const url = process.env.INVOICE_TEST_DATABASE_URL;
let db: PrismaClient;
const userId = randomUUID();
const other = randomUUID();
const orgId = randomUUID();
const request = (id = "") => new Request("http://localhost/", { headers: { cookie: id } });
const personal = { subject: "personal", name: "示例用户", taxId: "", email: "test@example.com" };
const draft = (titleId: string, amountCent = 800) => ({ titleId, amountCent, requestId: randomUUID(), note: "" });

describe.skipIf(!url)("个人开票与 PostgreSQL", () => {
  beforeAll(async () => {
    db = new PrismaClient({ datasourceUrl: url });
    await db.organization.create({ data: { id: orgId, name: orgId } });
    await db.user.createMany({ data: [userId, other].map((id) => ({ id, nickname: "invoice-test" })) });
    const base = {
      userId, category: "recharge", channel: "wechat", status: "paid",
      amountCent: 1000, productSnapshot: {}, priceSnapshot: {},
    } as const;
    await db.order.createMany({ data: [
      { ...base, id: randomUUID() },
      { ...base, id: randomUUID(), userId: other, amountCent: 5000 },
      { ...base, id: randomUUID(), category: "membership" },
      { ...base, id: randomUUID(), category: "enterprise" },
      { ...base, id: randomUUID(), organizationId: orgId },
      { ...base, id: randomUUID(), status: "refunded" },
      { ...base, id: randomUUID(), status: "closed" },
      { ...base, id: randomUUID(), status: "pending" },
    ] });
  });

  afterAll(async () => {
    const where = { userId: { in: [userId, other] } };
    await db.invoiceFile.deleteMany({ where: { application: where } });
    await db.invoiceApplication.deleteMany({ where });
    await db.invoiceTitle.deleteMany({ where });
    await db.order.deleteMany({ where });
    await db.user.deleteMany({ where: { id: where.userId } });
    await db.organization.deleteMany({ where: { id: orgId } });
    await db.$disconnect();
  });

  it("只统计本人有效充值，未登录无法查看，不能冒用他人抬头", async () => {
    expect((await invoices(request())).status).toBe(401);
    const list = await orders(request(userId));
    expect((await list.json()).data).toHaveLength(5);
    expect((await readInvoices(userId)).totalCent).toBe(1000);
    const [title, concurrent] = await Promise.all([saveTitle(other, personal), saveTitle(other, personal)]);
    expect(concurrent).toEqual(title);
    expect(await saveTitle(other, personal)).toEqual(title);
    await expect(applyForInvoice(userId, draft(title.id))).rejects.toMatchObject({ status: 404 });
    expect((await readInvoices(userId)).titles).toHaveLength(0);
    await db.user.update({ where: { id: other }, data: { status: "disabled" } });
    expect((await invoices(request(other))).status).toBe(403);
    await db.user.update({ where: { id: other }, data: { status: "active" } });
  });

  it("并发提交不超额，重试复用原单，驳回恢复额度，已开票文件按归属读取", async () => {
    const title = await saveTitle(userId, personal);
    const attempts = [draft(title.id), draft(title.id)];
    const results = await Promise.allSettled(attempts.map((input) => applyForInvoice(userId, input)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")?.reason.code).toBe("INSUFFICIENT_AMOUNT");
    const winner = attempts[results.findIndex((r) => r.status === "fulfilled")];
    const { id } = await applyForInvoice(userId, winner);
    await expect(applyForInvoice(userId, { ...winner, amountCent: 1 })).rejects.toMatchObject({ status: 409 });
    await db.invoiceTitle.update({ where: { id: title.id }, data: { name: "新抬头" } });
    const current = await readInvoices(userId);
    expect(current.availableCent).toBe(200);
    expect(current.records).toHaveLength(1);
    expect(current.records[0].name).toBe(personal.name);
    await db.invoiceApplication.update({ where: { id }, data: { status: "rejected" } });
    expect((await readInvoices(userId)).availableCent).toBe(1000);
    const next = await applyForInvoice(userId, draft(title.id, 1000));
    const ctx = { params: Promise.resolve(next) };
    const pdf = Buffer.from("test-only");
    await db.invoiceFile.create({ data: { applicationId: next.id, pdf } });
    expect((await download(request(userId), ctx)).status).toBe(404);
    await db.invoiceApplication.update({ where: next, data: { status: "issued" } });
    expect((await readInvoices(userId)).availableCent).toBe(0);
    expect((await download(request(other), ctx)).status).toBe(404);
    const response = await download(request(userId), ctx);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(pdf);
  });
});
