import { accountRoute } from "@/lib/account-server";
import { jsonError } from "@/lib/admin/http";
import { getPrisma } from "@/lib/db";

export function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return accountRoute(request, async (userId) => {
    const { id } = await context.params;
    const file = await getPrisma().invoiceFile.findFirst({
      where: { applicationId: id, application: { userId, status: "issued" } },
      select: { pdf: true },
    });
    if (!file) return jsonError(404, "NOT_FOUND", "发票文件暂不可用");
    return new Response(new Uint8Array(file.pdf), { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="invoice.pdf"',
      "X-Content-Type-Options": "nosniff",
    } });
  });
}
