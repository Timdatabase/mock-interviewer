import { z } from "zod";
import { accountClient, siteOrigin } from "@/lib/account/server";
import { admin } from "@/lib/account/membership";
import { historyOwner } from "@/lib/account/progress";
import { progressSchema } from "@/lib/schemas/progress";

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
async function handle(request: Request) {
  try {
    if (
      request.method !== "GET" &&
      request.headers.get("origin") !== siteOrigin()
    )
      return reply(null, 403);
    const client = await accountClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error || !user) return reply(null, 401);
    const owner = historyOwner(user.id);
    // Reject an old tab's pending write after an account change.
    if (request.headers.get("x-signal-owner") !== owner)
      return reply(null, 403);
    const bucket = admin().storage.from("signal-progress-v1");
    const params = new URL(request.url).searchParams;
    const size = 6;
    if (request.method === "GET") {
      const offset = z.coerce
        .number()
        .int()
        .nonnegative()
        .parse(params.get("offset") ?? 0);
      const list = await bucket.list(owner, {
        limit: size + 1,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (list.error) throw list.error;
      const rows = await Promise.all(
        list.data.slice(0, size).map(async (file) => {
          const id = z.uuid().parse(file.name.replace(/\.json$/, ""));
          const result = await bucket.download(owner + "/" + id + ".json", {
            cacheNonce: crypto.randomUUID(),
          });
          if (result.error) throw result.error;
          return progressSchema.parse(JSON.parse(await result.data.text()));
        }),
      );
      return reply({
        rows,
        next: list.data.length > size ? offset + size : null,
      });
    }
    if (request.method === "DELETE") {
      const id = z.uuid().safeParse(params.get("id"));
      if (!id.success) return reply(null, 400);
      const result = await bucket.remove([owner + "/" + id.data + ".json"]);
      if (result.error) throw result.error;
      return reply(true);
    }
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return reply(null, 415);
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 524288) return reply(null, 413);
    const parsed = progressSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return reply(null, 400);
    const result = await bucket.upload(
      owner + "/" + parsed.data.id + ".json",
      Buffer.from(JSON.stringify(parsed.data)),
      { contentType: "application/json", cacheControl: "0", upsert: true },
    );
    if (result.error) throw result.error;
    return reply(true);
  } catch (e) {
    return reply(
      null,
      e instanceof SyntaxError || e instanceof z.ZodError ? 400 : 503,
    );
  }
}
export { handle as GET, handle as PUT, handle as DELETE };
