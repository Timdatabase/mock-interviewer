import { build } from "esbuild";
import { test } from "node:test";
import assert from "node:assert/strict";
const { outputFiles } = await build({
  entryPoints: ["lib/interview/diagram.ts"],
  write: false,
  format: "esm",
});
const { anchor, ends, describe, without, bounds } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const api = {
  id: "api",
  x: 0,
  y: 0,
  w: 100,
  h: 60,
  label: "API",
  kind: "service",
};
const db = { ...api, id: "db", kind: "database", label: "Database", x: 300 };
const blocks = [api, db];
const arrow = {
  id: "link",
  kind: "arrow",
  start: anchor(blocks, { x: 50, y: 30 }),
  end: anchor(blocks, { x: 350, y: 30 }),
  label: "Read",
};
const scene = [...blocks, arrow];
test("arrows attach to edges and follow moved blocks", () => {
  assert.deepEqual(ends(scene, arrow), [
    { x: 104, y: 30 },
    { x: 296, y: 30 },
  ]);
  assert.equal(ends([api, { ...db, x: 400 }, arrow], arrow)[1].x, 396);
  assert.deepEqual(without(scene, "db"), [api]);
  assert.deepEqual(without(scene, "link"), blocks);
});
test("diagram context preserves direction and export includes off-screen strokes", () => {
  assert.match(describe(scene), /API #1 → Read → Database #2/);
  const box = bounds([...scene, { kind: "pen", points: [{ x: -50, y: 100 }] }]);
  assert(box.x < -50 && box.x + box.w > 400 && box.y + box.h > 100);
});
