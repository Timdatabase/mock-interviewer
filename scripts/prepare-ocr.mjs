import { mkdir, copyFile } from "node:fs/promises";
import { basename } from "node:path";

await mkdir("public/_ocr", { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  await copyFile("node_modules/" + file, "public/_ocr/" + basename(file));
}
