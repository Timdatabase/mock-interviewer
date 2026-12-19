import { configSchema } from "@/lib/interview/config";
import { matchingQuestions } from "@/lib/interview/questions";

export async function POST(request: Request) {
  const parsed = configSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  return Response.json({ count: matchingQuestions(parsed.data).length });
}
