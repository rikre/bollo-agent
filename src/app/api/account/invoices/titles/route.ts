import { accountRoute } from "@/lib/account-server";
import { saveTitle } from "@/lib/invoice-server";
import { jsonError, jsonOk } from "@/lib/admin/http";

export function POST(request: Request) {
  return accountRoute(request, async (userId) => {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return jsonError(415, "INVALID_CONTENT", "请使用 JSON 保存抬头");
    }
    return jsonOk(await saveTitle(userId, await request.json().catch(() => null)));
  });
}
