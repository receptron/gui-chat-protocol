/**
 * Reference `FileOps` with `writeIf`, over an in-memory store, written with
 * zero type assertions. Compiling it proves a host can implement the optional
 * member; `test/test_writeIf.ts` runs it against the contract.
 *
 * One `createSerialLock` per path stands in for the host's per-path lock: the
 * compare and the write of one call cannot interleave with another call's.
 */

import {
  createSerialLock,
  WriteConflictError,
  type FileOps,
  type SerialLock,
  type WriteExpectation,
} from "../../src/index";

const HEX_RADIX = 16;
const HEX_DIGITS_PER_BYTE = 2;

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(HEX_RADIX).padStart(HEX_DIGITS_PER_BYTE, "0"),
  ).join("");
}

function toBytes(content: string | Uint8Array): Uint8Array {
  return typeof content === "string"
    ? new TextEncoder().encode(content)
    : new Uint8Array(content);
}

async function matches(
  stored: Uint8Array | undefined,
  expect: WriteExpectation,
): Promise<boolean> {
  if (expect === "absent") return stored === undefined;
  return stored !== undefined && (await sha256Hex(stored)) === expect.sha256;
}

export interface FakeFiles {
  files: FileOps;
  store: Map<string, Uint8Array>;
}

export function createFakeFiles(): FakeFiles {
  const store = new Map<string, Uint8Array>();
  const locks = new Map<string, SerialLock>();
  const locked = <T>(rel: string, step: () => Promise<T>): Promise<T> => {
    const lock = locks.get(rel) ?? createSerialLock();
    locks.set(rel, lock);
    return lock(step);
  };
  const stored = (rel: string): Uint8Array => {
    const bytes = store.get(rel);
    if (bytes === undefined) throw new Error(`No such file: ${rel}`);
    return bytes;
  };
  return { store, files: fileOps(store, locked, stored) };
}

type Locked = <T>(rel: string, step: () => Promise<T>) => Promise<T>;

function fileOps(
  store: Map<string, Uint8Array>,
  locked: Locked,
  stored: (rel: string) => Uint8Array,
): FileOps {
  return {
    read: async (rel) => new TextDecoder().decode(stored(rel)),
    readBytes: async (rel) => new Uint8Array(stored(rel)),
    write: (rel, content) =>
      locked(rel, async () => void store.set(rel, toBytes(content))),
    readDir: async () => [...store.keys()],
    stat: async (rel) => ({ mtimeMs: 0, size: stored(rel).length }),
    exists: async (rel) => store.has(rel),
    unlink: (rel) => locked(rel, async () => void store.delete(rel)),
    writeIf: (rel, content, expect) =>
      locked(rel, async () => {
        if (!(await matches(store.get(rel), expect)))
          throw new WriteConflictError(rel);
        const bytes = toBytes(content);
        store.set(rel, bytes);
        return { sha256: await sha256Hex(bytes) };
      }),
  };
}
