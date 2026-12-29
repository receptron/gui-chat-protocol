/**
 * The error a host's `FileOps.writeIf` rejects with when the stored file is not
 * the one expected (2.4).
 */

export const WRITE_CONFLICT_ERROR_NAME = "WriteConflictError";

/**
 * A conditional write lost: the stored bytes' hash differs from the expected
 * one, or the file exists when `"absent"` was expected. Nothing was written.
 *
 * A host may throw this class or its own error with the same `name`; plugins
 * recognise either with `isWriteConflictError`, never with `instanceof`.
 */
export class WriteConflictError extends Error {
  override readonly name = WRITE_CONFLICT_ERROR_NAME;

  // A structural options type: `ErrorOptions` needs lib ES2022, which consumers
  // targeting ES2020 do not load, and the published declaration would not compile.
  constructor(
    readonly rel: string,
    options?: { cause?: unknown },
  ) {
    super(
      `Conditional write to ${rel} lost: the stored file is not the one expected`,
      options,
    );
  }
}

/** The part of a write conflict a plugin may rely on, whichever class threw it. */
export interface WriteConflictLike {
  readonly name: typeof WRITE_CONFLICT_ERROR_NAME;
}

function nameOf(value: object): unknown {
  try {
    return Reflect.get(value, "name");
  } catch {
    return undefined;
  }
}

/**
 * Whether `error` is a lost conditional write. Decided by `name`, so an error
 * from the host's own class, from another copy of this package or from another
 * realm counts; a throwing `name` getter or a revoked proxy is not a conflict.
 * Functions are read too: one with that `name` matches `WriteConflictLike`, so
 * rejecting it would make the predicate's false branch lie.
 */
export function isWriteConflictError(
  error: unknown,
): error is WriteConflictLike {
  if (typeof error !== "object" && typeof error !== "function") return false;
  if (error === null) return false;
  return nameOf(error) === WRITE_CONFLICT_ERROR_NAME;
}
