import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";

import { collectFileReads } from "#src/ide/media/file-reads.js";
import { allIndexKeys, queryIndex } from "#src/ide/project/framework/indexes.js";
import { resolveReferences } from "#src/ide/project/workspace/workspace.js";
import { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { Capability } from "#src/protocol/names/capability.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import type { CapabilityWaitOptions } from "./capability-wait.ts";

/** Every call that can wait for a capability: they share one options type, one default and one error. */
const WAITING_CALLS = [
  {
    type: IndexesMessageType.QUERY_INDEX,
    call: (options?: CapabilityWaitOptions) => queryIndex("headings", "Setup", options)
  },
  {
    type: IndexesMessageType.ALL_INDEX_KEYS,
    call: (options?: CapabilityWaitOptions) => allIndexKeys("headings", options)
  },
  {
    type: WorkspaceMessageType.RESOLVE_REFERENCES,
    call: (options?: CapabilityWaitOptions) => resolveReferences("/project/README.md", options)
  }
];

/** A fake IDE that answers every waiting call with `answer`, the limits it was asked with, and the ids it gave up. */
async function ideThat(answer: () => Promise<never[]> | never[]) {
  const limits: (number | null)[] = [];
  const cancelled: number[] = [];
  const ide = await createFakeIde();
  for (const { type } of WAITING_CALLS) {
    ide.answer(type, ({ data: { timeoutMs } }) => {
      limits.push(timeoutMs);
      return answer();
    });
  }
  ide.answer(SessionMessageType.CANCEL_REQUEST, ({ data: { requestId } }) => {
    cancelled.push(requestId);
  });
  return {
    ide,
    limits,
    cancelled
  };
}

for (const { type, call } of WAITING_CALLS) {
  test(`${type} waits a minute unless it says otherwise, Infinity has no limit, and a provider does not wait`, async () => {
    const { ide, limits } = await ideThat(() => []);
    await call();
    await call({ timeoutMs: 0 });
    await call({ timeoutMs: 1.5 });
    await call({ timeoutMs: Infinity });
    await collectFileReads(async () => {
      await call();
      await call({ timeoutMs: 40 });
    }).result;
    assert.deepEqual(limits, [60_000, 0, 2, null, 0, 40]);
    await ide.stop();
  });

  test(`${type} refuses a limit that is no duration before the IDE is asked`, async () => {
    const { ide, limits } = await ideThat(() => []);
    for (const timeoutMs of [-1, NaN]) {
      await assert.rejects(call({ timeoutMs }), {
        name: "RangeError",
        message: new RegExp(`timeoutMs is ${timeoutMs}`, "u")
      });
    }

    assert.deepEqual(limits, []);
    await ide.stop();
  });

  test(`${type} rejects without the index, which is not an empty answer`, async () => {
    const { ide } = await ideThat(() => {
      throw new CapabilityUnavailableError({ capability: Capability.INDEX });
    });
    await assert.rejects(call(), error => {
      assert(error instanceof CapabilityUnavailableError);
      assert.equal(error.capability, "index");
      return true;
    });
    await ide.stop();
  });

  test(`${type} ends with its signal, in the IDE too, and a late answer goes nowhere`, async () => {
    const late = Promise.withResolvers<never[]>();
    const { ide, limits, cancelled } = await ideThat(() => late.promise);
    const editing = new AbortController();
    const waiting = call({ signal: editing.signal });
    editing.abort(new Error("the user typed on"));
    await assert.rejects(waiting, /the user typed on/u);
    assert.equal(getEventListeners(editing.signal, "abort").length, 0);
    await ide.settle();
    assert.equal(cancelled.length, 1);
    late.resolve([]);
    await ide.settle();
    // One that is aborted already never reaches the IDE
    await assert.rejects(call({ signal: editing.signal }), /the user typed on/u);
    assert.equal(limits.length, 1);
    assert.equal(cancelled.length, 1);
    await ide.stop();
  });

  test(`${type} keeps no listener on a signal that never aborts, whichever way it ends`, async () => {
    const { signal } = new AbortController();
    let hasIndex = true;
    const { ide, cancelled } = await ideThat(() => {
      if (!hasIndex) {
        throw new CapabilityUnavailableError({ capability: Capability.INDEX });
      }

      return [];
    });
    await call({ signal });
    hasIndex = false;
    await assert.rejects(call({ signal }), CapabilityUnavailableError);
    assert.equal(getEventListeners(signal, "abort").length, 0);
    assert.deepEqual(cancelled, []);
    await ide.stop();
  });
}
