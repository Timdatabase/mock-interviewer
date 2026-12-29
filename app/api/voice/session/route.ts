import { demo } from "@/lib/voice/demo";
import { checkAccess } from "@/lib/account/access";
import { authorizeVoice } from "@/lib/voice/authorize";

export async function POST(request: Request) {
  if (new URL(request.url).searchParams.get("demo") === "1")
    return demo(request);
  const denied = await checkAccess(request, "voice");
  if (denied)
    return Response.json(
      { error: denied.error },
      { status: denied.status, headers: { "Cache-Control": "no-store" } },
    );
  return authorizeVoice();
}
