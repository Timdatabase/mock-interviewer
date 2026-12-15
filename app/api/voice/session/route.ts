import { checkAccess } from "@/lib/account/access";
import { authorizeVoice } from "@/lib/voice/authorize";

export async function POST(request: Request) {
  const denied = await checkAccess(request, "voice");
  if (denied)
    return Response.json(
      { error: denied.error },
      { status: denied.status, headers: { "Cache-Control": "no-store" } },
    );
  return authorizeVoice();
}
