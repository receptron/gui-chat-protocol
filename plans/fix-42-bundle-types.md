# fix: ship bundled type declarations again (#42)

## Problem

`vite-plugin-dts` v5 renamed `rollupTypes` to `bundleTypes`. `vite.config.ts` still passed
`rollupTypes: true`, which v5 ignores, so `vite build` emitted one `.d.ts` per source file with
extensionless relative imports (`export * from './types'`). Under `moduleResolution: "nodenext"`
TypeScript refuses those, and every export of `gui-chat-protocol` reads as missing. `yarn typecheck`
did not notice: it checks the source, and `tsconfig.json` does not include `vite.config.ts`.

## Fix

- `vite.config.ts`: `bundleTypes: true`.
- `@microsoft/api-extractor` as a devDependency (the plugin bundles through it).
- `scripts/emit-cts-types.mjs` (part of `yarn build`): copies each bundled `.d.ts` to a `.d.cts`, and
  the exports map gives `require` its own `types`. One `.d.ts` for both conditions made CommonJS
  consumers read ESM declarations ("masquerading as ESM", TS1479 / TS1541 under node16).
- `scripts/check-dist-types.mjs` (`yarn check:dist-types`, run in CI after `yarn build`): lists every
  export of each built entry with the TypeScript API and imports all of them by name from an ES
  module and from a CommonJS module, under `node16`, `nodenext` and `bundler`.

## Verification

- With `rollupTypes` the check fails; with the old single-`types` exports map it fails (TS1479 /
  TS1541); with both fixes it passes.
- `dist/*.d.ts` hold no relative imports outside doc comments.
