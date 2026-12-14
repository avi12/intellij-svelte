import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { checkinFeature } from "#src/app/features/project/vcs/checkin.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { CheckinMessageType } from "#src/protocol/areas/project/checkin.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

const COMMIT = {
  provider: "lint",
  message: "a",
  files: [],
  projectPath: "/p"
};

test("a run of the entry that follows an edit replaces only what changed", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  let hellos = 0;
  host.onMessage(SessionMessageType.HELLO, () => {
    hellos += 1;
    return { version: PROTOCOL_VERSION };
  });
  host.onMessage(RenderingMessageType.COMMIT, () => {});
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });
  const events: string[] = [];
  function kept() {
    events.push("kept attached");
    return () => {
      events.push("kept detached");
    };
  }
  function checkin(problem: string) {
    const handlers = {
      lint: {
        beforeCheckin: () => problem
      }
    };
    return {
      key: "checkin",
      inputs: [handlers],
      feature: checkinFeature(handlers)
    };
  }

  function definition({ problem, background }: { problem: string; background: string }) {
    return {
      background: background === "first" ? firstBackground : secondBackground,
      liveFeatures: [
        {
          key: "kept",
          inputs: [kept],
          feature: kept
        },
        checkin(problem)
      ]
    };
  }

  function firstBackground() {
    holdUntilStop(() => events.push("first background stopped"));
  }

  function secondBackground() {
    events.push("second background ran");
  }

  await runPluginInDevelopment(
    definition({
      problem: "old",
      background: "first"
    })
  );
  assert.deepEqual(await host.sendMessage(CheckinMessageType.BEFORE_CHECKIN, COMMIT), { problem: "old" });
  await runPluginInDevelopment(
    definition({
      problem: "new",
      background: "second"
    })
  );
  await nextTick();
  assert.deepEqual(await host.sendMessage(CheckinMessageType.BEFORE_CHECKIN, COMMIT), { problem: "new" });
  assert.deepEqual(events, ["kept attached", "first background stopped", "second background ran"]);
  await runPluginInDevelopment({});
  assert.equal(events.at(-1), "kept detached");
  await assert.rejects(host.sendMessage(CheckinMessageType.BEFORE_CHECKIN, COMMIT));
  assert.equal(hellos, 1);
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});

test("a feature whose new version throws as it attaches keeps the version that ran", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, () => {});
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });
  const working = {
    lint: {
      beforeCheckin: () => "old"
    }
  };
  await runPluginInDevelopment({
    liveFeatures: [
      {
        key: "checkin",
        inputs: [working],
        feature: checkinFeature(working)
      }
    ]
  });

  await assert.rejects(
    runPluginInDevelopment({
      liveFeatures: [
        {
          key: "checkin",
          inputs: [],
          feature() {
            throw new Error("a broken feature");
          }
        }
      ]
    }),
    /a broken feature/u
  );

  assert.deepEqual(await host.sendMessage(CheckinMessageType.BEFORE_CHECKIN, COMMIT), { problem: "old" });
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});
