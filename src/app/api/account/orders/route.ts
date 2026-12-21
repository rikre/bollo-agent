import { accountRoute } from "@/lib/account-server";
import { jsonOk } from "@/lib/admin/http";
import { getPrisma } from "@/lib/db";

export function GET(request: Request) {
  return accountRoute(request, async (userId) => {
    const orders = await getPrisma().order.findMany({
      where: { userId, organizationId: null, category: { in: ["recharge", "membership"] } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, category: true, channel: true, amountCent: true, credits: true,
        status: true, createdAt: true, paidAt: true,
      },
    });
    return jsonOk(orders);
  });
}
