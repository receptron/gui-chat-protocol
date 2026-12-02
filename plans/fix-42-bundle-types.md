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
- `scripts/check-dist-types.mjs` (`yarn check:dist-types`, run in CI after `yarn build`): compiles a
  consumer against the built package under `nodenext` and `bundler`, importing from the root, `/vue`
  and `/react`, and reaching a core member through an adapter.

## Verification

- With `rollupTypes` the check fails; with `bundleTypes` it passes.
- `dist/*.d.ts` hold no relative imports outside doc comments.
