import { usingInvites, invitation, inviteCookie } from "@/lib/account/invites";
import { cookies } from "next/headers";
import { accountClient, identity, siteOrigin } from "@/lib/account/server";
import { NextResponse } from "next/server";

const headers = { "Cache-Control": "private, no-store" };
type Context = RouteContext<"/auth/[action]">;
function target(raw: string | null) {
  const url = new URL("/", siteOrigin());
  if (raw?.startsWith("/")) {
    const next = new URL(url.origin + raw);
    if (next.pathname === "/companion" || next.pathname === "/interview") {
      url.pathname = next.pathname;
      url.search = next.search;
    }
  }
  return url;
}

export async function GET(request: Request, context: Context) {
  const { action } = await context.params;
  const params = new URL(request.url).searchParams;
  if (action === "status") {
    try {
      const account = await identity();
      return Response.json(account, { headers });
    } catch {
      return Response.json({ state: "unavailable" }, { headers, status: 503 });
    }
  }
  if (usingInvites()) return new Response(null, { status: 404 });
  if (action !== "start" && action !== "callback")
    return new Response(null, { status: 404 });
  const destination = target(params.get("next"));
  try {
    const client = await accountClient();
    if (action === "start") {
      const callback = new URL("/auth/callback", siteOrigin());
      callback.searchParams.set(
        "next",
        destination.pathname + destination.search,
      );
      const { data, error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.href },
      });
      if (!error && data.url)
        return NextResponse.redirect(data.url, { headers });
    } else {
      const code = params.get("code");
      if (code && !(await client.auth.exchangeCodeForSession(code)).error)
        return NextResponse.redirect(destination, { headers });
    }
  } catch {
    /* The UI offers retry without exposing provider errors. */
  }
  destination.searchParams.set("signin", "failed");
  return NextResponse.redirect(destination, { headers });
}

export async function POST(request: Request, context: Context) {
  const { action } = await context.params;
  if (request.headers.get("origin") !== siteOrigin())
    return new Response(null, { status: 403 });
  if (usingInvites()) {
    const jar = await cookies();
    const options = {
      httpOnly: true,
      secure: true,
      sameSite: "lax" as const,
      path: "/",
    };
    if (action === "logout") {
      jar.set(inviteCookie, "", { ...options, maxAge: 0 });
      return new Response(null, { status: 204, headers });
    }
    if (action !== "invite") return new Response(null, { status: 404 });
    if (
      !request.headers.get("content-type")?.startsWith("text/plain") ||
      Number(request.headers.get("content-length")) > 128
    )
      return new Response(null, { status: 400 });
    const code = (await request.text()).trim().toLowerCase();
    if (!invitation(code)) return new Response(null, { status: 401, headers });
    jar.set(inviteCookie, code, { ...options, maxAge: 14 * 86400 });
    return new Response(null, { status: 204, headers });
  }
  if (action !== "logout") return new Response(null, { status: 404 });
  const client = await accountClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  return new Response(null, { status: error ? 503 : 204, headers });
}
