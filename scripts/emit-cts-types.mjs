// Copies each bundled declaration file to a `.d.cts` beside it, for the `require` condition (#42).
// One `.d.ts` served to both conditions makes a CommonJS consumer read ESM declarations ("masquerading
// as ESM"), which TypeScript rejects under node16 / nodenext. The bundled files hold no relative
// imports, so the same text is valid as a CommonJS declaration file. Run after `vite build`.
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ENTRIES = ["index", "vue", "react"];

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
ENTRIES.forEach((entry) => {
  const source = path.join(dist, `${entry}.d.ts`);
  if (!existsSync(source)) throw new Error(`${source} is missing: run vite build first`);
  copyFileSync(source, path.join(dist, `${entry}.d.cts`));
});
console.log(`[emit-cts-types] wrote ${ENTRIES.map((entry) => `${entry}.d.cts`).join(", ")}`);
