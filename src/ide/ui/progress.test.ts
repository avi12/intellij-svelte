import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { ProgressMessageType } from "#src/protocol/areas/ui/progress.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { withProgress } from "./progress.ts";

function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const seen: string[] = [];
  const reports: unknown[] = [];
  const state: {
    started?: { progressId: number };
    ended?: { notice?: string | undefined };
  } = {};
  host.onMessage(ProgressMessageType.START_PROGRESS, ({ data }) => {
    seen.push("start");
    state.started = data;
  });
  host.onMessage(ProgressMessageType.REPORT_PROGRESS, ({ data }) => {
    reports.push(data);
  });
  host.onMessage(ProgressMessageType.END_PROGRESS, ({ data }) => {
    seen.push("end");
    state.ended = data;
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return {
    host,
    seen,
    reports,
    state,
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

function tick() {
  return new Promise(resolve => setTimeout(resolve, 10));
}

test("a progress shows, reports and ends around the work, which returns its result", async () => {
  const fake = startFakeHost();
  const result = await withProgress({ title: "Indexing" }, async progress => {
    progress.report({
      value: 0.5,
      message: "half"
    });
    await tick();
    return 42;
  });
  await tick();
  assert.equal(result, 42);
  assert.deepEqual(fake.seen, ["start", "end"]);
  assert.deepEqual(fake.state.started, {
    progressId: fake.state.started?.progressId,
    title: "Indexing",
    location: "statusBar",
    isCancellable: false
  });
  assert.equal(fake.reports.length, 1);
  fake.stop();
});

test("an error in the work propagates, and the progress still ends without a balloon", async () => {
  const fake = startFakeHost();
  await assert.rejects(
    withProgress(
      {
        title: "Fails",
        notify: true
      },
      () => {
        throw new Error("boom");
      }
    ),
    /boom/u
  );
  await tick();
  assert.deepEqual(fake.seen, ["start", "end"]);
  assert.equal(fake.state.ended?.notice, undefined);
  fake.stop();
});

test("a result balloon is asked for with notify, as the title or the text given", async () => {
  const fake = startFakeHost();
  await withProgress(
    {
      title: "Sync",
      notify: true
    },
    () => {}
  );
  await tick();
  assert.equal(fake.state.ended?.notice, "Sync finished");
  await withProgress(
    {
      title: "Sync",
      notify: "All synced"
    },
    () => {}
  );
  await tick();
  assert.equal(fake.state.ended?.notice, "All synced");
  fake.stop();
});

test("Cancel in the IDE aborts the signal the work holds", async () => {
  const fake = startFakeHost();
  const work = withProgress(
    {
      title: "Long",
      isCancellable: true,
      location: "modal"
    },
    async ({ signal }) => {
      await new Promise<void>(resolve => signal.addEventListener("abort", () => resolve()));
      return signal.aborted;
    }
  );
  await tick();
  await fake.host.sendMessage(ProgressMessageType.PROGRESS_CANCELLED, {
    progressId: fake.state.started?.progressId ?? -1
  });
  assert.equal(await work, true);
  fake.stop();
});

test("a signal of the caller aborts the work's signal too", async () => {
  const fake = startFakeHost();
  const outer = new AbortController();
  const result = await withProgress(
    {
      title: "Linked",
      signal: outer.signal
    },
    ({ signal }) => {
      outer.abort();
      return signal.aborted;
    }
  );
  assert.equal(result, true);
  fake.stop();
});
