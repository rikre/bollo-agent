import { z } from "zod";

export const subjectLabels = { personal: "个人", company: "企业" };
export const statusLabels = { pending: "处理中", issued: "已开票", rejected: "已驳回" };

export const titleSchema = z.strictObject({
  subject: z.enum(["personal", "company"]),
  name: z.string().trim().min(1, "请填写发票抬头").max(120, "抬头最多 120 字"),
  email: z.string().trim().max(254).pipe(z.email("请填写有效的接收邮箱")),
  taxId: z.string().trim().toUpperCase(),
}).refine(
  ({ subject, taxId }) => subject === "personal" ? taxId === "" : /^[A-Z0-9]{15,20}$/.test(taxId),
  { message: "请填写 15 至 20 位企业税号，仅限字母和数字", path: ["taxId"] },
);

export const applicationSchema = z.strictObject({
  titleId: z.string().min(1, "请选择发票抬头").max(64),
  amountCent: z.int().positive("请输入大于零的开票金额").max(2147483647, "单次开票金额过大"),
  note: z.string().trim().max(300, "备注最多 300 字"),
  requestId: z.uuid(),
});

export type TitleInput = z.infer<typeof titleSchema>;
export type InvoiceTitle = TitleInput & { id: string };
export type InvoiceRecord = TitleInput & {
  id: string;
  amountCent: number;
  createdAt: string;
  status: keyof typeof statusLabels;
  note: string;
  rejectionReason: string | null;
  hasFile: boolean;
};
export type InvoiceOverview = {
  totalCent: number;
  availableCent: number;
  titles: InvoiceTitle[];
  records: InvoiceRecord[];
};

export function parseAmount(value: string): number | null {
  const input = value.trim();
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(".");
  const cent = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cent > 0 && cent <= 2147483647 ? cent : null;
}

export function money(cent: number) {
  return "¥" + (cent / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}
