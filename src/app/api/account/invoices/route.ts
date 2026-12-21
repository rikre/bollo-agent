import { accountRoute } from "@/lib/account-server";
import { applyForInvoice, readInvoices } from "@/lib/invoice-server";
import { jsonError, jsonOk } from "@/lib/admin/http";

export function GET(request: Request) {
  return accountRoute(request, async (userId) => jsonOk(await readInvoices(userId)));
}

export function POST(request: Request) {
  return accountRoute(request, async (userId) => {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return jsonError(415, "INVALID_CONTENT", "请使用 JSON 提交申请");
    }
    return jsonOk(await applyForInvoice(userId, await request.json().catch(() => null)));
  });
}
