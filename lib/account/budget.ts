import { list, put } from "@vercel/blob";

const limits = { voice: 3, assistant: 10, screen: 3, compiler: 50 };

export async function reserveAttempt(id: string, feature: keyof typeof limits) {
  const day = new Date().toISOString().slice(0, 10);
  const prefix = "usage/" + day + "/" + id + "/" + feature + "/";
  // Each numbered slot can be created once, even across concurrent functions.
  const limit = limits[feature];
  const { blobs } = await list({ prefix, limit });
  const used = new Set(blobs.map((b) => b.pathname));
  for (let slot = 0; slot < limit; slot++) {
    const path = prefix + slot + ".txt";
    if (used.has(path)) continue;
    try {
      await put(path, "1", {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      return true;
    } catch (error) {
      const current = await list({ prefix: path, limit: 1 });
      if (current.blobs[0]?.pathname !== path) throw error;
    }
  }
  return false;
}
