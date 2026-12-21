import "server-only";
import { Prisma } from "@prisma/client";
import { getPrisma, type PrismaTx } from "@/lib/db";
import { AdminApiError } from "@/lib/admin/http";
import { applicationSchema, titleSchema, type InvoiceOverview } from "@/lib/invoices";

const titleFields = { subject: true, name: true, email: true, taxId: true } as const;

async function invoiceBalance(tx: PrismaTx, userId: string) {
  const paid = await tx.order.aggregate({
    where: {
      userId, organizationId: null, category: "recharge", status: "paid",
      refundedAt: null, refundNo: null, amountCent: { gt: 0 },
    },
    _sum: { amountCent: true },
  });
  const used = await tx.invoiceApplication.aggregate({
    where: { userId, status: { in: ["pending", "issued"] } },
    _sum: { amountCent: true },
  });
  const totalCent = paid._sum.amountCent ?? 0;
  return { totalCent, availableCent: Math.max(0, totalCent - (used._sum.amountCent ?? 0)) };
}

export function readInvoices(userId: string): Promise<InvoiceOverview> {
  return getPrisma().$transaction(async (tx) => {
    const balance = await invoiceBalance(tx, userId);
    const titles = await tx.invoiceTitle.findMany({
      where: { userId }, select: { id: true, ...titleFields }, orderBy: { createdAt: "desc" },
    });
    const records = await tx.invoiceApplication.findMany({
      where: { userId }, orderBy: { createdAt: "desc" },
      select: {
        id: true, ...titleFields, amountCent: true, note: true, status: true,
        rejectionReason: true, createdAt: true, file: { select: { applicationId: true } },
      },
    });
    return {
      ...balance, titles,
      records: records.map(({ createdAt, file, ...record }) => ({
        ...record, createdAt: createdAt.toISOString(), hasFile: record.status === "issued" && !!file,
      })),
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
}

export async function saveTitle(userId: string, input: unknown) {
  const title = { userId, ...titleSchema.parse(input) };
  // 空 update 的 upsert 可能先查后插。重复保存时由唯一索引仲裁，再读同一条抬头。
  const db = getPrisma();
  const [, saved] = await db.$transaction([
    db.invoiceTitle.createMany({ data: [title], skipDuplicates: true }),
    db.invoiceTitle.findUniqueOrThrow({
      where: { userId_subject_name_taxId_email: title }, select: { id: true, ...titleFields },
    }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  return saved;
}

export async function applyForInvoice(userId: string, input: unknown) {
  const data = applicationSchema.parse(input);
  const { titleId, requestId, amountCent, note } = data;
  return getPrisma().$transaction(async (tx) => {
    // 串行处理同一账号的提交，拿到锁后才读取额度，兼容多标签页和网络重试。
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const previous = await tx.invoiceApplication.findUnique({
      where: { userId_requestId: { userId, requestId } },
      select: { id: true, titleId: true, amountCent: true, note: true },
    });
    if (previous) {
      if (previous.titleId !== titleId || previous.amountCent !== amountCent || previous.note !== note) {
        throw new AdminApiError(409, "REQUEST_CONFLICT", "该申请已提交，请返回查看申请记录");
      }
      return { id: previous.id };
    }
    const title = await tx.invoiceTitle.findUnique({
      where: { userId_id: { userId, id: titleId } }, select: titleFields,
    });
    if (!title) throw new AdminApiError(404, "TITLE_NOT_FOUND", "请选择本人保存的发票抬头");
    const { availableCent } = await invoiceBalance(tx, userId);
    if (amountCent > availableCent) {
      throw new AdminApiError(409, "INSUFFICIENT_AMOUNT", "可申请金额已变化，请核对额度后重新提交");
    }
    return tx.invoiceApplication.create({
      data: { ...data, ...title, userId }, select: { id: true },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
