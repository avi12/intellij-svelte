import assert from "node:assert/strict";
import { test } from "node:test";

import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { hasIndex, onIndexStateChanged } from "./index-state.ts";
import type * as IndexStateModule from "./index-state.ts";
import { allIndexKeys, IndexUnavailableError, queryIndex } from "./indexes.ts";

const HEADING = {
  key: "Setup",
  path: "/project/README.md",
  start: 2,
  end: 7
};

test("what the index holds comes back, and an empty index is an empty answer", async () => {
  const ide = await createFakeIde();
  ide.answer(IndexesMessageType.QUERY_INDEX, ({ data: { key } }) => ({
    hasIndex: true,
    occurrences: key === HEADING.key ? [HEADING] : []
  }));
  ide.answer(IndexesMessageType.ALL_INDEX_KEYS, () => ({
    hasIndex: true,
    keys: [HEADING.key]
  }));
  assert.deepEqual(await queryIndex("headings", HEADING.key), [HEADING]);
  assert.deepEqual(await queryIndex("headings", "Usage"), []);
  assert.deepEqual(await allIndexKeys("headings"), [HEADING.key]);
  await ide.stop();
});

test("a project with no index rejects with an error that names the index asked for", async () => {
  const ide = await createFakeIde();
  ide.answer(IndexesMessageType.QUERY_INDEX, () => ({ hasIndex: false }));
  ide.answer(IndexesMessageType.ALL_INDEX_KEYS, () => ({ hasIndex: false }));
  for (const read of [() => queryIndex("headings"), () => allIndexKeys("headings")]) {
    await assert.rejects(read, error => {
      assert(error instanceof IndexUnavailableError);
      assert.equal(error.indexName, "headings");
      assert.match(error.message, /"headings".*hasIndex\(\)/u);
      return true;
    });
  }

  await ide.stop();
});

test("hasIndex asks the host, and a listener hears each change until it stops", async () => {
  const ide = await createFakeIde();
  const heard: boolean[] = [];
  const stop = onIndexStateChanged(isPresent => {
    heard.push(isPresent);
  });
  ide.answer(IndexesMessageType.READ_INDEX_STATE, () => ({
    hasIndex: false,
    revision: 1
  }));
  assert.equal(await hasIndex(), false);
  await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
    hasIndex: true,
    revision: 2
  });
  assert.deepEqual(heard, [true]);
  stop();
  const again = onIndexStateChanged(isPresent => {
    heard.push(isPresent);
  });
  await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
    hasIndex: false,
    revision: 3
  });
  assert.deepEqual(heard, [true, false]);
  again();
  await ide.stop();
});

test("an answer and a report that pass each other leave the newer state", async () => {
  const ide = await createFakeIde();
  const heard: boolean[] = [];
  const stop = onIndexStateChanged(isPresent => {
    heard.push(isPresent);
  });
  // The host read its state, then the index came, and the report overtook the answer
  ide.answer(IndexesMessageType.READ_INDEX_STATE, async () => {
    await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
      hasIndex: true,
      revision: 2
    });
    return {
      hasIndex: false,
      revision: 1
    };
  });
  assert.equal(await hasIndex(), true);
  await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
    hasIndex: false,
    revision: 1
  });
  assert.deepEqual(heard, [true]);
  stop();
  await ide.stop();
});

test("a report is taken when nothing listens, and is known to the next question", async () => {
  const ide = await createFakeIde();
  await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
    hasIndex: true,
    revision: 2
  });
  ide.answer(IndexesMessageType.READ_INDEX_STATE, () => ({
    hasIndex: false,
    revision: 1
  }));
  assert.equal(await hasIndex(), true);
  await ide.stop();
});

test("a second copy of the framework, as a development run loads one, hears the reports too", async () => {
  const ide = await createFakeIde();
  const copy: typeof IndexStateModule = await import(`./index-state.ts?copy=${Date.now()}`);
  const heard: string[] = [];
  onIndexStateChanged(() => {
    heard.push("first");
  });
  copy.onIndexStateChanged(() => {
    heard.push("second");
  });
  await ide.host.sendMessage(IndexesMessageType.INDEX_STATE_CHANGED, {
    hasIndex: true,
    revision: 1
  });
  assert.deepEqual(heard, ["first", "second"]);
  await ide.stop();
});
