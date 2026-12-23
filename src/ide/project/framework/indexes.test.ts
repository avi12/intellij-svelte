import assert from "node:assert/strict";
import { test } from "node:test";

import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { allIndexKeys, queryIndex } from "./indexes.ts";

const HEADING = {
  key: "Setup",
  path: "/project/README.md",
  start: 2,
  end: 7
};

test("what the index holds comes back, and an empty index is an empty answer", async () => {
  const ide = await createFakeIde();
  ide.answer(IndexesMessageType.QUERY_INDEX, ({ data: { key } }) => (key === HEADING.key ? [HEADING] : []));
  ide.answer(IndexesMessageType.ALL_INDEX_KEYS, () => [HEADING.key]);
  assert.deepEqual(await queryIndex("headings", HEADING.key), [HEADING]);
  assert.deepEqual(await queryIndex("headings", "Usage"), []);
  assert.deepEqual(await allIndexKeys("headings"), [HEADING.key]);
  await ide.stop();
});

test("queryIndex passes its key and its limit on", async () => {
  const ide = await createFakeIde();
  const asked: unknown[] = [];
  ide.answer(IndexesMessageType.QUERY_INDEX, ({ data }) => {
    asked.push(data);
    return [];
  });
  await queryIndex("headings", "Setup", { timeoutMs: 5 });
  await queryIndex("headings", undefined, { timeoutMs: 0 });
  assert.deepEqual(asked, [
    {
      name: "headings",
      key: "Setup",
      timeoutMs: 5
    },
    {
      name: "headings",
      timeoutMs: 0
    }
  ]);
  await ide.stop();
});
