# feat: `FileOps.writeIf`, `WriteConflictError` and `ToolResult.dataRefs` (#58)

## Problem

The data-description proposal (#57, Revision 25) needs a conditional write from hosts and a way for a result to refer to data. The spreadsheet plugin's trial declares both privately, so no host can implement them against a shared type, and it recognises a lost write with `instanceof` on its own class.

## Scope

Only what a host has to honour. The description types and helpers stay in the spreadsheet plugin until the second trial plugin (Revision 25, "Trials before freezing").

## Approach

- `FileOps.writeIf?` in `src/runtime.ts`, optional so existing hosts keep compiling. Its expectation is `{ sha256 }` (lowercase hex of the stored bytes) or `"absent"`; it resolves with the hash of the bytes now stored. The host makes it atomic with its own `write`, `unlink` and `writeIf` on the same file; the doc names one way (a per-path lock around compare-and-rename in the process that owns the workspace).
- `WriteConflictError` and `isWriteConflictError` in `src/writeConflict.ts`. The check reads `name`, not `instanceof`, so a host's own class with that name, an error from a second copy of this package, or one from another realm is recognised. Reading `name` is guarded, since a host error may be a proxy or carry a throwing getter.
- `DataRef` and `ToolResult.dataRefs?` in `src/types.ts`. `dataRefs` never makes a card; `data` stays the only render signal, and `jsonData` is unchanged.
- Version 2.4.0 with a ChangeLog entry, as the previous additive releases did in their feature PR.

## Decisions (asked of the user)

- Scope: only the types a host needs, not the helpers.
- Recognising a conflict: a class plus a name-based check, rather than `instanceof` alone or a non-throwing result.

## Verification

- `test/types/pinnedSignatures.ts` pins `writeIf`, `WriteExpectation`, `DataRef` and `dataRefs`; each pin is checked by breaking what it pins and seeing typecheck fail.
- `test/types/fakeHostRuntime.ts` implements `writeIf` without assertions, over an in-memory store.
- `test/test_writeConflict.ts` covers `isWriteConflictError` both ways: the class, a plain object or foreign class with the name, a cross-realm error, and non-matches (other names, `null`, primitives, a throwing getter, a revoked proxy).
- `yarn format`, `lint`, `build`, `typecheck`, `test`, `check:dist-types`, `knip`.
