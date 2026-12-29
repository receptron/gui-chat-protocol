// Compiles consumers against the BUILT package (#42): every export of every entry point, from an
// ES module and from a CommonJS module, under moduleResolution node16, nodenext and bundler. The
// published `.d.ts` once carried extensionless relative imports that node16/nodenext refuse, and one
// `.d.ts` served to `require` made CommonJS consumers read ESM declarations; `yarn typecheck` checks
// the source, never the shipped types. Consumers compile against lib ES2020. Run after `yarn build`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require(path.join(root, "node_modules", "typescript"));
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");

const ENTRIES = [
  { specifier: "gui-chat-protocol", file: "index" },
  { specifier: "gui-chat-protocol/vue", file: "vue" },
  { specifier: "gui-chat-protocol/react", file: "react" },
];

/** Every export of a built declaration file, split into values and types. */
function exportsOf(file) {
  const declaration = path.join(root, "dist", `${file}.d.ts`);
  const program = ts.createProgram([declaration], { noEmit: true, skipLibCheck: true });
  const checker = program.getTypeChecker();
  const moduleSymbol = checker.getSymbolAtLocation(program.getSourceFile(declaration));
  if (!moduleSymbol) throw new Error(`${declaration} declares no module`);
  return checker.getExportsOfModule(moduleSymbol).map((symbol) => {
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    return { name: symbol.getName(), isValue: (target.flags & ts.SymbolFlags.Value) !== 0 };
  });
}

/** Named imports of every export: a name the declarations do not provide fails with TS2305. Values
 *  are imported as values, so a value exported as a type alone would fail too. */
function importLines(specifier, alias, exported) {
  const local = (name) => `${alias}_${name}`;
  const values = exported.filter((entry) => entry.isValue).map(({ name }) => name);
  const types = exported.filter((entry) => !entry.isValue).map(({ name }) => name);
  const named = (names) => names.map((name) => `${name} as ${local(name)}`).join(", ");
  return [
    ...(values.length ? [`import { ${named(values)} } from "${specifier}";`] : []),
    ...(types.length ? [`import type { ${named(types)} } from "${specifier}";`] : []),
    ...values.map((name) => `export const use_${local(name)} = ${local(name)};`),
  ];
}

// The same text compiles as an ES module (.mts) and as CommonJS (.cts): TypeScript resolves each
// through the matching `import` / `require` condition of the exports map.
const consumerSource = (surfaces) => [...surfaces.flatMap(({ specifier, exported }, index) => importLines(specifier, `M${index}`, exported)), ""].join("\n");

function compile(resolution, surfaces) {
  const dir = mkdtempSync(path.join(tmpdir(), `gcp-dist-types-${resolution}-`));
  try {
    mkdirSync(path.join(dir, "node_modules"));
    symlinkSync(root, path.join(dir, "node_modules", "gui-chat-protocol"), "junction");
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
    const files = ["esm.mts", ...(resolution === "bundler" ? [] : ["cjs.cts"])];
    files.forEach((file) => writeFileSync(path.join(dir, file), consumerSource(surfaces)));
    const module = resolution === "bundler" ? "esnext" : resolution;
    // The oldest library a consumer is assumed to load: a declaration naming a newer global
    // (`ErrorOptions` is ES2022) breaks every consumer below it, used or not.
    const compilerOptions = { module, moduleResolution: resolution, target: "es2020", lib: ["es2020", "dom"], strict: true, noEmit: true, types: [], skipLibCheck: false };
    writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions, files }));
    execFileSync(process.execPath, [tsc, "-p", dir], { stdio: "inherit" });
    console.log(`[check-dist-types] OK — ${resolution} (${files.join(", ")})`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  const surfaces = ENTRIES.map((entry) => ({ ...entry, exported: exportsOf(entry.file) }));
  surfaces.forEach(({ specifier, exported }) => {
    if (exported.length === 0) throw new Error(`${specifier} exports nothing — the bundled declarations are empty`);
    console.log(`[check-dist-types] ${specifier}: ${exported.length} exports`);
  });
  ["node16", "nodenext", "bundler"].forEach((resolution) => compile(resolution, surfaces));
} catch (err) {
  console.error(`[check-dist-types] the built declarations do not resolve for a consumer: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
