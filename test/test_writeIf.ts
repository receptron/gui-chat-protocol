import { test } from "node:test";
import assert from "node:assert/strict";

import { isWriteConflictError } from "../src/writeConflict";
import { createFakeFiles, sha256Hex } from "./types/fakeFileOps";

// The reference host in `./types/fakeFileOps` run against the contract a
// plugin relies on: the token is the hash of the stored bytes, a stale or
// "absent" expectation loses with a recognisable conflict, racing creates or
// racing writes of different bytes on one token have exactly one winner, and
// storing the same bytes again leaves the token valid.

const PATH = "data/sales.csv.gcmeta.json";
const FIRST = '{"v":1}';
const SECOND = '{"v":2}';
const RACERS = 8;

async function writeIfOrConflict(
  run: () => Promise<{ sha256: string }>,
): Promise<string> {
  try {
    return (await run()).sha256;
  } catch (error) {
    assert.ok(isWriteConflictError(error), String(error));
    return "conflict";
  }
}

test("creates when absent and returns the stored bytes' hash", async () => {
  const { files, store } = createFakeFiles();
  const written = await files.writeIf?.(PATH, FIRST, "absent");
  const bytes = store.get(PATH);
  assert.ok(bytes);
  assert.equal(written?.sha256, await sha256Hex(bytes));
  assert.match(written?.sha256 ?? "", /^[0-9a-f]{64}$/);
});

test("replaces only when the token is the stored bytes' hash", async () => {
  const { files } = createFakeFiles();
  const first = await files.writeIf?.(PATH, FIRST, "absent");
  assert.ok(first);
  const second = await files.writeIf?.(PATH, SECOND, first);
  assert.equal(await files.read(PATH), SECOND);
  assert.notEqual(second?.sha256, first.sha256);
});

test("a stale token or an existing file loses and writes nothing", async () => {
  const { files } = createFakeFiles();
  const first = await files.writeIf?.(PATH, FIRST, "absent");
  assert.ok(first);
  await files.write(PATH, SECOND);
  const stale = () => files.writeIf?.(PATH, FIRST, first) ?? Promise.reject();
  const exists = () =>
    files.writeIf?.(PATH, FIRST, "absent") ?? Promise.reject();
  assert.equal(await writeIfOrConflict(stale), "conflict");
  assert.equal(await writeIfOrConflict(exists), "conflict");
  assert.equal(await files.read(PATH), SECOND);
});

test("of racing writers on one expectation exactly one wins", async () => {
  const { files } = createFakeFiles();
  const outcomes = await Promise.all(
    Array.from({ length: RACERS }, (_, index) =>
      writeIfOrConflict(
        () =>
          files.writeIf?.(PATH, `{"w":${index}}`, "absent") ?? Promise.reject(),
      ),
    ),
  );
  const winners = outcomes.filter((outcome) => outcome !== "conflict");
  assert.equal(winners.length, 1);
});

test("of racing writes of different bytes on one token exactly one wins", async () => {
  const { files } = createFakeFiles();
  const first = await files.writeIf?.(PATH, FIRST, "absent");
  assert.ok(first);
  const outcomes = await Promise.all(
    Array.from({ length: RACERS }, (_, index) =>
      writeIfOrConflict(
        () =>
          files.writeIf?.(PATH, `{"r":${index}}`, first) ?? Promise.reject(),
      ),
    ),
  );
  assert.equal(outcomes.filter((outcome) => outcome !== "conflict").length, 1);
});

test("storing the same bytes again leaves the token valid", async () => {
  const { files } = createFakeFiles();
  const first = await files.writeIf?.(PATH, FIRST, "absent");
  assert.ok(first);
  const again = await files.writeIf?.(PATH, FIRST, first);
  assert.equal(again?.sha256, first.sha256);
  const next = await files.writeIf?.(PATH, SECOND, first);
  assert.equal(await files.read(PATH), SECOND);
  assert.notEqual(next?.sha256, first.sha256);
});
