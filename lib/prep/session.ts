import { z } from "zod";
import { inputSchema, planSchema } from "./plan";
export const key = "signal.prep.v1";
export const sessionSchema = inputSchema.extend({
  drills: planSchema.shape.drills,
  ai: z.boolean(),
  done: z.array(z.string()),
});
export type PrepSession = z.infer<typeof sessionSchema>;
export function loadPlan() {
  try {
    return sessionSchema.parse(
      JSON.parse(sessionStorage.getItem(key) ?? "null"),
    );
  } catch {
    return null;
  }
}
export function savePlan(plan: PrepSession | null) {
  try {
    if (plan) sessionStorage.setItem(key, JSON.stringify(plan));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
