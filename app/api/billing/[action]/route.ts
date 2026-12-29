import { billingEnabled, billingUrl } from "@/lib/account/billing";
import { identity, siteOrigin } from "@/lib/account/server";
export async function POST(
  request: Request,
  context: RouteContext<"/api/billing/[action]">,
) {
  const { action } = await context.params;
  if (!billingEnabled() || (action !== "checkout" && action !== "portal"))
    return new Response(null, { status: 404 });
  const origin = siteOrigin();
  if (request.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  try {
    const account = await identity();
    if (
      !("id" in account) ||
      !account.id ||
      ("invite" in account && account.invite)
    )
      return new Response(null, { status: 401 });
    return Response.redirect(await billingUrl(account.id, action, origin), 303);
  } catch {
    return Response.redirect(origin + "/plans?billing=error", 303);
  }
}
