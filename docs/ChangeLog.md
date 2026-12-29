# Changelog

## 2.4.0 — 2026-12-30

Additive; nothing existing changes. The host side of data descriptions
([#57](https://github.com/receptron/gui-chat-protocol/issues/57),
[#58](https://github.com/receptron/gui-chat-protocol/issues/58)).

- **`FileOps.writeIf`** (optional): write only if the stored file's SHA-256 is the expected one, or
  the file is absent; resolves with the new hash, rejects with a write conflict otherwise. The host
  makes it atomic with its own writes to that file. Without it, descriptions are read-only. See
  [`spec/PLUGIN_RUNTIME.md`](../spec/PLUGIN_RUNTIME.md#writeif-24).
- **`WriteConflictError`**, **`isWriteConflictError`**, `WRITE_CONFLICT_ERROR_NAME`: the conflict
  is recognised by its `name`, so a host's own error class, a second copy of this package or another
  realm still counts.
- **`ToolResult.dataRefs`** (optional), **`DataRef`**, **`DataRefUse`**: the datasets a call read or
  produced, by reference. Never a render signal; not part of `jsonData`.
- The description types and helpers stay in `@gui-chat-plugin/spreadsheet` until a second trial
  plugin has used them.

## 2.3.1 — 2026-12-05

Fix release: the published type declarations resolve again. No runtime code changes.

- **Type declarations are bundled again** ([#42](https://github.com/receptron/gui-chat-protocol/issues/42), [#44](https://github.com/receptron/gui-chat-protocol/pull/44)).
  Since the `vite-plugin-dts` v5 upgrade, `2.3.0` shipped one `.d.ts` per source file with
  extensionless relative imports (`export * from './types'`). Under `moduleResolution: "node16"` /
  `"nodenext"` TypeScript refuses those, so every export of the package read as missing. v5
  renamed `rollupTypes` to `bundleTypes` and ignores the old name; the build now sets
  `bundleTypes: true` and emits a single bundled declaration per entry (root, `/vue`, `/react`).
- **CommonJS consumers get their own declarations.** Each bundled `.d.ts` is also emitted as a
  `.d.cts`, and the `exports` map now nests `types` under `import` and `require`. A `require`
  consumer no longer reads ESM declarations ("masquerading as ESM", TS1479 / TS1541 under
  `node16`). This predates the v5 upgrade.
- **Checked in CI:** `yarn check:dist-types` lists every export of each built entry and imports
  all of them by name from an ES module and a CommonJS module, under `node16`, `nodenext` and
  `bundler` (ESM only).
- Docs: the README explains MulmoKit, Mulmo Apps and the MulmoClaude / MulmoTerminal hosts
  ([#46](https://github.com/receptron/gui-chat-protocol/pull/46)) and how to build a Mulmo App and
  try it in a host ([#49](https://github.com/receptron/gui-chat-protocol/pull/49)).
- Internal: devDependency refreshes ([#41](https://github.com/receptron/gui-chat-protocol/pull/41),
  [#43](https://github.com/receptron/gui-chat-protocol/pull/43),
  [#50](https://github.com/receptron/gui-chat-protocol/pull/50),
  [#51](https://github.com/receptron/gui-chat-protocol/pull/51)). There are no runtime
  `dependencies`, and `peerDependencies` (`react`, `vue`) are unchanged.

## 2.3.0 — 2026-09-30

Additive; nothing existing changes.

- **`ARTIFACTS_ROOT`** (`"artifacts"`): the workspace directory `files.artifacts` is rooted at. A
  file a plugin writes as `charts/x.chart.json` is `artifacts/charts/x.chart.json` in the
  workspace, and a tool reports that form to the model. Until now hosts and plugins each spelled
  the literal; `@gui-chat-plugin/common`'s artifact path builders are the first to take it from
  here. See
  [`spec/PLUGIN_RUNTIME.md`](../spec/PLUGIN_RUNTIME.md#files--data-config-artifacts-).

## 2.2.0 — 2026-09-28

Additive; nothing existing changes.

- **`ToolContext.conversationId?: string`**: which conversation a call belongs to, for hosts that
  run several at once (tabs sharing one server, sessions). A plugin that keeps state in memory
  between calls keeps it per conversation. Found when MulmoChat moved the slideshow tools to its
  server: two tabs shared one slideshow in progress. See
  [`spec/API_REFERENCE.md`](../spec/API_REFERENCE.md#conversationid-22).

## 2.1.0 — 2026-09-28

Additive; nothing existing changes.

- **Sequences.** `ToolResult.sequence?: SequenceStep | null` says where a step-by-step tool's
  sequence is (a slideshow's slide, a story's panel), `ToolContext.userSpokeAt?: number` tells a
  plugin when the user last spoke, and `createSequenceKeeper(options)` is the host side: it asks the
  model once to go on when a reply ends mid-sequence. From MulmoChat and MulmoGlass, whose slideshow
  and storyboard tools move into a package that needs it. See
  [`spec/API_REFERENCE.md`](../spec/API_REFERENCE.md#sequences-21).
- **`context.app` conventions documented**: `generateImage(prompt)` and
  `editImages(prompt, imagePaths)`, as MulmoChat and MulmoGlass provide them (`editImages` takes
  the arguments of MulmoClaude's tool of that name).

## 2.0.0 — 2026-08-03

- **BREAKING: `dispatch` / `subscribe` / `getConfig` take a reader; `publish` drops its type parameter** ([#30](https://github.com/receptron/gui-chat-protocol/issues/30)). Four signatures let the *caller* name a type that nothing verified, and the *host* had to produce it from an untyped HTTP response or channel frame — unprovable by construction, so no host could implement them without a type assertion. The package already answered this correctly one file over: `fetchJson<T>` requires `opts.parse`. These now do the same.

  ```ts
  // before — the plugin names the type, nobody checks it
  const list = await dispatch<Bookmark[]>({ kind: "list" });

  // after — the plugin says how to get it
  const list = await dispatch({ kind: "list" }, (raw) => Bookmarks.parse(raw));
  ```

  | | before | after |
  |---|---|---|
  | `dispatch` | `dispatch<T>(args)` | `dispatch(args)` → `unknown`, or `dispatch(args, parse)` |
  | `subscribe` | `subscribe<T>(name, handler)` | `subscribe(name, handler)` with `unknown`, or `subscribe(name, { parse }, handler)` |
  | `getConfig` | `getConfig<T>(key)` | `getConfig(key)` → `unknown`, or `getConfig(key, parse)` |
  | `publish` | `publish<T>(name, payload)` | `publish(name, payload)` — `payload: unknown` |

  The rule underneath, written up in [`spec/PLUGIN_RUNTIME.md`](../spec/PLUGIN_RUNTIME.md#why-these-take-a-reader): **a type parameter that appears only in the return position is a type assertion with nicer syntax** — `dispatch<Bookmark[]>(args)` and `(await dispatch(args)) as Bookmark[]` were the same thing, except the second is visible to a reviewer. Passing a reader turns `T` from a *declaration* into an *inference*, derived from `parse`'s return type. `publish<T>` was the opposite case: `T` sat in an argument position, so it was inferred and could not lie — just useless, since the type does not survive JSON. It was deleted rather than fixed.

  **Still compiles** — call sites that already treated the result as untyped:

  ```ts
  const raw = await dispatch(args);                    // was `unknown`, still `unknown`
  subscribe("changed", (payload) => { … });            // un-annotated parameter
  ```

  **Breaks** — every route by which a caller used to obtain a narrowed type. All three are the same defect wearing different clothes, which is why an explicit type argument is not the only thing to grep for:

  ```ts
  dispatch<Bookmark[]>(args);                          // 1. explicit type argument
  subscribe("changed", (p: Bookmark[]) => { … });      // 2. T inferred from the handler annotation
  const list: Bookmark[] = await dispatch(args);       // 3. T inferred from the assignment target
  const model: string | undefined = app.getConfig("m");//    (same for getConfig)
  ```

  Every host implementing `BrowserPluginRuntime` / `PluginRuntime` / `ToolContextApp` also has to change. `subscribe`'s `parse` returns `T | null` because a subscription is a stream — a frame that does not match is **dropped**, not fatal.

  `subscribe` takes its reader **in an object** (`{ parse }`, like `fetchJson`'s `opts.parse`) rather than as a bare argument, and that is load-bearing rather than cosmetic. With a bare argument, forgetting the handler — `subscribe(name, parse)` — compiled: every unary function satisfies `(payload: unknown) => void`, because a `void` return type accepts any return value. The validator was silently registered AS the handler, so every frame was parsed and discarded, with no error at compile time or run time. An object is not callable, so that call is now a type error. Pinned by `HandlerlessSubscribeIsRejected`.

  One more rule the reader carries: **a `parse` that throws is a drop, not a channel outage**. The idiom documented for `dispatch` and `fetchJson` is `parse: (raw) => MySchema.parse(raw)`, and Zod's `parse` throws — so a plugin author copying it into `subscribe` would otherwise kill a shared channel, and every other subscriber on it, with one malformed frame. Hosts must catch, skip the frame, and keep delivering; the reference implementation does, and a test pins it (removing the guard turns it red).

  `ToolContextApp`'s index signature now returns `unknown` instead of `any` for the same reason: what a host's backend function hands back is not something this protocol can see.

  Verified two ways, because neither is sufficient alone: `test/types/fakeHostRuntime.ts` is a reference host implementation that compiles with **zero type assertions** (overload declarations + a rest-tuple union narrowed by `length`), and `test/types/pinnedSignatures.ts` pins the exact signatures — TypeScript relates overloaded sources leniently, so the reference host satisfies the *old* signature too and would not have caught a revert. Reverting each of the four, plus two near-misses (`parse?:` optional, `parse` unable to reject), turns the pins red.

- **Strict TypeScript + ESLint baseline** ([guide](https://github.com/isamu/zenn-docs/blob/master/guides/typescript-eslint-setup.md)). Seven compiler flags outside `strict` (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, …) were each measured at 0 errors on this tree and turned on. ESLint gains `tseslint.configs.strict` + `stylistic` — the latter is the only preset carrying `consistent-type-assertions`, now `assertionStyle: "never"`, so a package about type soundness can no longer ship an unchecked `as`. Type-information rules (`no-floating-promises`, `await-thenable`, …) run against the project service. `yarn lint` and `yarn format` now cover `test/` as well, and `tsconfig.json` typechecks `test/types/**`.

  Two pre-existing assertions in `src/vue.ts` (`useRuntime<E>()`, `pickMessages<M>()`) are the same unsound-generic family and are excluded via a documented allowlist entry rather than an inline disable — tracked in [#31](https://github.com/receptron/gui-chat-protocol/issues/31), since fixing them changes an API plugins call directly.

- **Dead-code and duplication scanners** ([#29](https://github.com/receptron/gui-chat-protocol/pull/29)). Two report-only static-analysis jobs, neither of which gates CI: **knip** (`knip.jsonc`, every rule `warn` or `off`) writes unused-file / unused-export / unused-dependency findings to the job summary, and **jscpd** v5.0.12 (pinned, SHA256-verified binary, no `--threshold`) uploads copy/paste findings as SARIF to code scanning. knip reports zero findings. jscpd's single clone — the logger shape mirrored between `PluginRuntime.log` and `BrowserPluginRuntime.log` — is left as-is deliberately: extracting a shared `PluginLogger` type would add an exported type to the published `.d.ts` surface, and the mirror is intentional (the `vue.ts` field is commented "Same shape as the server-side logger").

- **Dependency maintenance** ([#28](https://github.com/receptron/gui-chat-protocol/pull/28)). devDependencies only, all minor/patch: `@types/react` 19.2.17→19.2.18, `eslint` 10.3.0→10.8.0, `globals` 17.4.0→17.8.0, `react` 19.2.7→19.2.8, `vite` 8.1.5→8.2.0. `yarn audit` reports 0 vulnerabilities across 209 packages; `yarn-deduplicate` found nothing to collapse. No source or config changes were needed. **TypeScript deliberately held at `^6.0.3`** — TS 7 (native/tsgo) breaks `ts-node@10`, and `typescript-eslint@8` supports only `typescript <6.1.0`, so moving to TS 7 is its own migration.

📦 npm: [`gui-chat-protocol@2.0.0`](https://www.npmjs.com/package/gui-chat-protocol/v/2.0.0)

## 1.2.0 — 2026-07-24

- **`createSerialLock()` — new SDK surface** (#27). A factory that queues async work so it runs one at a time. Plugin authors doing read-modify-write against their own files need this: two parallel calls otherwise read the same snapshot and one update is silently dropped. Three places in [receptron/mulmoclaude](https://github.com/receptron/mulmoclaude) carried a byte-identical hand-rolled copy (`bookmarks-plugin`, `recipe-book-plugin`, and the `create-mulmoclaude-plugin` scaffold template — so every generated plugin inherited another copy). Exported from the root entry alongside `runtime` / `schema`; no new subpath.

  ```ts
  import { createSerialLock } from "gui-chat-protocol";

  const withWriteLock = createSerialLock();

  await withWriteLock(async () => {
    const current = await read();
    await write(current + 1); // cannot interleave with another call
  });
  ```

  The `.catch(() => undefined)` on the chain head is load-bearing and easy to get wrong when hand-copied: it stops a rejected call from poisoning the queue, while the caller that queued the failing work still sees its own error. Both properties are pinned by tests, and the serialisation itself is mutation-verified (dropping it turns the read-modify-write test red with `actual: 1, expected: 3` — exactly the dropped-update bug).

- **`createUseT` is now actually executed by tests** (#26). The existing suite covered only the pure `pickMessages` half and explicitly excluded `createUseT` as "two lines of glue" — but those two lines were what 1.1.0 changed (throw when the host provides nothing → English fallback), and three mulmoclaude plugins had their behaviour changed on that basis without the function ever running under test. Using `app.runWithContext()` lets `inject()` resolve outside a component `setup`, so the behaviour is verified headlessly with no DOM and no mounting.

📦 npm: [`gui-chat-protocol@1.2.0`](https://www.npmjs.com/package/gui-chat-protocol/v/1.2.0)
