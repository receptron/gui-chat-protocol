// Compiles a consumer against the BUILT package under `moduleResolution: "nodenext"` and "bundler"
// (#42). The published `.d.ts` once carried extensionless relative imports, which nodenext refuses,
// so every export read as missing; `yarn typecheck` checks the source, never the shipped types.
// Run after `yarn build`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");

const consumer = [
  'import { definePlugin, type ToolPluginCore, type ToolResult } from "gui-chat-protocol";',
  'import type { ToolPlugin } from "gui-chat-protocol/vue";',
  'import type { ToolPluginReact } from "gui-chat-protocol/react";',
  "export const define = definePlugin;",
  "export type Core = ToolPluginCore;",
  "export type Result = ToolResult;",
  "export type Vue = ToolPlugin;",
  "export type React = ToolPluginReact;",
  // A member of the core type must be reachable through the adapters' re-exports.
  'export type VueName = ToolPlugin["toolDefinition"];',
  "",
].join("\n");

function compile(resolution) {
  const dir = mkdtempSync(path.join(tmpdir(), `gcp-dist-types-${resolution}-`));
  try {
    mkdirSync(path.join(dir, "node_modules"));
    symlinkSync(root, path.join(dir, "node_modules", "gui-chat-protocol"), "junction");
    const module = resolution === "bundler" ? "esnext" : "nodenext";
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
    const compilerOptions = { module, moduleResolution: resolution, strict: true, noEmit: true, types: [], skipLibCheck: false };
    writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions, files: ["consumer.ts"] }));
    writeFileSync(path.join(dir, "consumer.ts"), consumer);
    execFileSync(process.execPath, [tsc, "-p", dir], { stdio: "inherit" });
    console.log(`[check-dist-types] OK — ${resolution}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  ["nodenext", "bundler"].forEach(compile);
} catch {
  console.error("[check-dist-types] the built .d.ts does not resolve for a consumer; see the tsc errors above");
  process.exit(1);
}
