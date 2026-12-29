import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

import {
  isWriteConflictError,
  WRITE_CONFLICT_ERROR_NAME,
  WriteConflictError,
} from "../src/writeConflict";

const REL = "data/x.csv";

class HostOwnConflict extends Error {
  override name = WRITE_CONFLICT_ERROR_NAME;
}

function conflictNamedFunction(): object {
  const conflict = () => undefined;
  Object.defineProperty(conflict, "name", { value: WRITE_CONFLICT_ERROR_NAME });
  return conflict;
}

function revokedProxy(): object {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  return proxy;
}

const RECOGNISED: [string, unknown][] = [
  ["this package's class", new WriteConflictError(REL)],
  ["a host's own class with the name", new HostOwnConflict("lost")],
  ["a plain object with the name", { name: WRITE_CONFLICT_ERROR_NAME }],
  ["a function with the name", conflictNamedFunction()],
  [
    "an error from another realm",
    runInNewContext(
      `Object.assign(new Error("x"), { name: "${WRITE_CONFLICT_ERROR_NAME}" })`,
    ),
  ],
];

const REJECTED: [string, unknown][] = [
  ["an ordinary error", new Error("disk full")],
  ["an error whose message names it", new Error(WRITE_CONFLICT_ERROR_NAME)],
  ["another name", Object.assign(new Error("x"), { name: "WriteConflict" })],
  ["the name as a string", WRITE_CONFLICT_ERROR_NAME],
  ["null", null],
  ["undefined", undefined],
  ["a number", 0],
  ["a function with another name", () => undefined],
  [
    "a throwing name getter",
    Object.defineProperty({}, "name", {
      get() {
        throw new Error("no");
      },
    }),
  ],
  ["a revoked proxy", revokedProxy()],
];

RECOGNISED.forEach(([label, value]) => {
  test(`recognises ${label}`, () => {
    assert.equal(isWriteConflictError(value), true);
  });
});

REJECTED.forEach(([label, value]) => {
  test(`does not take ${label} for a conflict`, () => {
    assert.equal(isWriteConflictError(value), false);
  });
});

test("the class keeps its path, message and cause", () => {
  const cause = new Error("rename failed");
  const error = new WriteConflictError(REL, { cause });
  assert.equal(error.name, WRITE_CONFLICT_ERROR_NAME);
  assert.equal(error.rel, REL);
  assert.equal(error.cause, cause);
  assert.ok(error.message.includes(REL));
  assert.ok(error instanceof Error);
});
