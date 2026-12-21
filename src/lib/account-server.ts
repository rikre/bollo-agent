import "server-only";
import { resolveAuthUser } from "@/lib/auth-server";
import { getPrisma } from "@/lib/db";
import { AdminApiError, jsonError } from "@/lib/admin/http";
import { ZodError } from "zod";

export async function accountRoute(request: Request, handle: (userId: string) => Promise<Response>) {
  try {
    // 会话检查始终使用 GET，避免把写请求的方法和查询参数转发到 auth/me。
    const session = await resolveAuthUser(new Request(new URL("/", request.url), {
      headers: { cookie: request.headers.get("cookie") ?? "" },
    }));
    if (!session?.id || session.id === "unknown") {
      return jsonError(401, "UNAUTHORIZED", "请先登录，再查看个人账单和发票");
    }
    const user = await getPrisma().user.findUnique({
      where: { id: session.id }, select: { status: true },
    });
    if (user?.status !== "active") {
      return jsonError(403, "ACCOUNT_UNAVAILABLE", "当前账号暂无法使用账单和开票服务");
    }
    const response = await handle(session.id);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "INVALID_INPUT", error.issues[0]?.message ?? "请核对填写的信息");
    }
    if (error instanceof AdminApiError && error.status < 500) {
      return jsonError(error.status, error.code, error.message);
    }
    // 数据库异常可能包含完整税号、抬头和邮箱。
    return jsonError(503, "ACCOUNT_SERVICE_UNAVAILABLE", "账单和开票服务暂不可用，请稍后重试");
  }
}
