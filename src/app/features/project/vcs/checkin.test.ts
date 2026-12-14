import assert from "node:assert/strict";
import { test } from "node:test";

import { liveFixture } from "#src/dev/server/live/live-fixture.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { checkinKind } from "#src/pipeline/kinds/project/checkin.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { CheckinMessageType } from "#src/protocol/areas/project/checkin.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { checkinFeature } from "./checkin.ts";

test("check-in handlers added, edited and removed apply to a development run", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });

  function check(provider: string) {
    return host.sendMessage(CheckinMessageType.BEFORE_CHECKIN, {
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
    file: `/p/${name}.checkin.ts`,
    hasCommitMessage: false
  }));
  assert.deepEqual(checkinKind.pluginXml(planned), checkinKind.pluginXml(planned.slice(1)));
  assert.deepEqual(checkinKind.pluginXml([]), {});
  assert.equal(
    checkinKind.hostProperties(planned.slice(1))["checkinHandlers"],
    '[{"provider":"b","hasCommitMessage":false}]'
  );
  assert.doesNotMatch(checkinKind.pluginXml(planned).extensions?.join("") ?? "", /commitMessageProvider/u);
});

test("a handler with a commitMessage declares the commit message provider", () => {
  const extensions = checkinKind
    .pluginXml([
      {
        name: "ticket",
        file: "/p/ticket.checkin.ts",
        hasCommitMessage: true
      }
    ])
    .extensions?.join("");
  assert.match(extensions ?? "", /<vcs\.commitMessageProvider implementation="[\w.]+HostCommitMessageProvider"/u);
});

test("commitMessage answers the dialog's message, and nothing when it throws or is missing", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });
  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        checkinFeature({
          ticket: {
            commitMessage: ({ changeList, files }) => `${changeList}: ${files.length} files`
          },
          broken: {
            commitMessage() {
              throw new Error("boom");
            }
          },
          check: {
            beforeCheckin: () => undefined
          }
        })
      )
    ]
  });
  function ask(provider: string) {
    return host.sendMessage(CheckinMessageType.COMMIT_MESSAGE, {
      provider,
      changeList: "Changes",
      files: ["/p/a.ts", "/p/b.ts"]
    });
  }
  const { error } = console;
  console.error = () => undefined;
  try {
    assert.deepEqual(await ask("ticket"), { message: "Changes: 2 files" });
    assert.deepEqual(await ask("broken"), { message: null });
    assert.deepEqual(await ask("check"), { message: null });
  } finally {
    console.error = error;
  }
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});
