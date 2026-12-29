import { copyFile, mkdir } from "node:fs/promises";
await mkdir("public/_pdf", { recursive: true });
await copyFile(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "public/_pdf/pdf.worker.min.mjs",
);
