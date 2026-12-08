import assert from "node:assert/strict";
import { test } from "node:test";

import { liveFixture } from "#src/dev/server/live/live-fixture.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { checkinKind } from "#src/pipeline/kinds/project/checkin.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType, PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { checkinFeature } from "./checkin.ts";

test("check-in handlers added, edited and removed apply to a development run", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(MessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });

  function check(provider: string) {
    return host.sendMessage(MessageType.BEFORE_CHECKIN, {
      provider,
      message: "WIP",
      files: []
    });
  }

  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        checkinFeature({
          wip: {
            beforeCheckin: () => "first"
          }
        })
      )
    ]
  });
  assert.deepEqual(await check("wip"), { problem: "first" });

  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        checkinFeature({
          wip: {
            beforeCheckin: () => undefined
          },
          broken: {
            beforeCheckin() {
              throw new Error("boom");
            }
          }
        })
      )
    ]
  });
  assert.deepEqual(await check("wip"), { problem: null });
  assert.match((await check("broken")).problem ?? "", /boom/u);

  await runPluginInDevelopment({});
  await assert.rejects(check("wip"));
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});

test("the host reads the handlers from a property, and one factory serves all of them", () => {
  const planned = ["a", "b"].map(name => ({
    name,
    file: `/p/${name}.checkin.ts`
  }));
  assert.deepEqual(checkinKind.pluginXml(planned), checkinKind.pluginXml(planned.slice(1)));
  assert.deepEqual(checkinKind.pluginXml([]), {});
  assert.equal(checkinKind.hostProperties(planned.slice(1))["checkinHandlers"], '[{"provider":"b"}]');
});
