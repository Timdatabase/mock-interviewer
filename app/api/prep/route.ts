import { checkAccess } from "@/lib/account/access";
import { inputSchema } from "@/lib/prep/plan";
import { generate } from "@/lib/prep/generate";
export const maxDuration = 65;
function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}
export async function POST(request: Request) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return failure("AI is unavailable. Use the private planner.", 503);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return failure("Send JSON.", 415);
  const input = inputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return failure("Check your guide and time settings.", 400);
  const denied = await checkAccess(request, "assistant");
  if (denied) return failure(denied.error, denied.status);
  try {
    return Response.json(await generate(input.data, key, request.signal), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return failure(
      "Couldn’t verify an AI plan against your guide. Try a shorter excerpt or switch to private planning.",
      502,
    );
  }
}
