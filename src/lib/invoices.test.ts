import { describe, expect, it } from "vitest";
import { applicationSchema, money, parseAmount, titleSchema } from "./invoices";

describe("开票输入", () => {
  it("金额精确到分，不接受负数、零、科学计数和多余小数", () => {
    expect(parseAmount("0.01")).toBe(1);
    expect(parseAmount("6.8")).toBe(680);
    expect(parseAmount("8.03")).toBe(803);
    expect(money(1000)).toBe("¥10.00");
    for (const input of ["", "-1", "0.00", "1.001", "1e2", "21474836.48", "NaN"]) {
      expect(parseAmount(input)).toBeNull();
    }
  });

  it("个人不带税号，企业必须提供税号，邮箱和抬头必填", () => {
    const title = { subject: "personal", name: " 示例 ", taxId: "", email: "test@example.com" };
    expect(titleSchema.parse(title).name).toBe("示例");
    for (const fields of [{ name: " " }, { email: "test" }, { subject: "company" }, { taxId: "123" }]) {
      expect(titleSchema.safeParse({ ...title, ...fields }).success).toBe(false);
    }
    const company = { ...title, subject: "company", taxId: "test12345678901234" };
    expect(titleSchema.parse(company).taxId).toBe("TEST12345678901234");
  });

  it("拒绝额外指定申请人、票据状态、抬头快照及非整数金额", () => {
    const draft = { requestId: crypto.randomUUID(), amountCent: 1, titleId: "test", note: "" };
    expect(applicationSchema.safeParse(draft).success).toBe(true);
    for (const fields of [{ userId: "other" }, { status: "issued" }, { name: "A" },
      { amountCent: 1.5 }, { amountCent: 0 }, { note: "a".repeat(301) }]) {
      expect(applicationSchema.safeParse({ ...draft, ...fields }).success).toBe(false);
    }
  });
});
