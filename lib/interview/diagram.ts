export type Point = { x: number; y: number };
export type Block = Point & {
  id: string;
  kind: "service" | "database" | "ellipse" | "diamond" | "text";
  w: number;
  h: number;
  label: string;
};
export type Endpoint = Point & { node?: string };
export type Arrow = {
  kind: "arrow";
  id: string;
  start: Endpoint;
  end: Endpoint;
  label: string;
};
export type Stroke = { kind: "pen"; id: string; points: Point[] };
export type Shape = Block | Arrow | Stroke;
export function isBlock(s: Shape): s is Block {
  return s.kind !== "arrow" && s.kind !== "pen";
}
export function center(b: Block) {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}
export function anchor(items: Shape[], p: Point): Endpoint {
  const hit = items.findLast(
    (s) =>
      isBlock(s) &&
      p.x >= s.x - 7 &&
      p.x <= s.x + s.w + 7 &&
      p.y >= s.y - 7 &&
      p.y <= s.y + s.h + 7,
  );
  return hit ? { ...p, node: hit.id } : p;
}
export function ends(items: Shape[], edge: Arrow) {
  function resolve(e: Endpoint) {
    const node = items.find((s) => s.id === e.node);
    return node && isBlock(node) ? node : undefined;
  }
  const a = resolve(edge.start),
    b = resolve(edge.end);
  function clip(shape: Block | undefined, fallback: Point, target: Point) {
    if (!shape) return fallback;
    const { x, y } = center(shape),
      dx = target.x - x,
      dy = target.y - y;
    const u = Math.abs((dx * 2) / shape.w),
      v = Math.abs((dy * 2) / shape.h);
    const divisor =
      shape.kind === "ellipse"
        ? Math.hypot(u, v)
        : shape.kind === "diamond"
          ? u + v
          : Math.max(u, v);
    const factor = 1 / (divisor || 1) + 4 / (Math.hypot(dx, dy) || 1);
    return { x: x + dx * factor, y: y + dy * factor };
  }
  return [
    clip(a, edge.start, b ? center(b) : edge.end),
    clip(b, edge.end, a ? center(a) : edge.start),
  ];
}
export function bounds(items: Shape[]) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const s of items) {
    const points =
      s.kind === "pen"
        ? s.points
        : s.kind === "arrow"
          ? ends(items, s)
          : [s, { x: s.x + s.w, y: s.y + s.h }];
    for (const p of points) {
      left = Math.min(left, p.x);
      top = Math.min(top, p.y);
      right = Math.max(right, p.x);
      bottom = Math.max(bottom, p.y);
    }
  }
  return {
    x: left - 48,
    y: top - 48,
    w: right - left + 96,
    h: bottom - top + 96,
  };
}
export function without(items: Shape[], id: string) {
  return items.filter(
    (s) =>
      s.id !== id &&
      (s.kind !== "arrow" || (s.start.node !== id && s.end.node !== id)),
  );
}
export function describe(items: Shape[]) {
  const names = new Map(
    items
      .filter(isBlock)
      .map((s, i) => [s.id, (s.label || s.kind) + " #" + (i + 1)]),
  );
  return items
    .map((s) =>
      s.kind === "pen"
        ? "Freehand stroke"
        : s.kind === "arrow"
          ? [
              names.get(s.start.node ?? "") ?? "unattached",
              s.label,
              names.get(s.end.node ?? "") ?? "unattached",
            ]
              .filter(Boolean)
              .join(" → ")
          : names.get(s.id) + " (" + s.kind + ")",
    )
    .join("\n")
    .slice(0, 3000);
}
