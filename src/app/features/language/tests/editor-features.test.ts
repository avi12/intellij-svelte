import assert from "node:assert/strict";
import { test } from "node:test";

import { bannerFeature } from "#src/app/features/language/markers/banner.js";
import { foldingFeature } from "#src/app/features/language/markers/folding.js";
import { markersFeature } from "#src/app/features/language/markers/line-markers.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

const REQUEST = {
  provider: PROVIDER,
  ...DOCUMENT
};

test("folding ranges get a placeholder and start open unless they say otherwise", async () => {
  const { host, stop } = await startFakeHost([
    foldingFeature({
      [PROVIDER]: {
        run: () => [
          {
            start: 0,
            end: 3
          },
          {
            start: 4,
            end: 9,
            placeholder: "greeting",
            isCollapsed: true
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(MessageType.FOLDING_RANGES, REQUEST), [
    {
      start: 0,
      end: 3,
      placeholder: "...",
      isCollapsed: false
    },
    {
      start: 4,
      end: 9,
      placeholder: "greeting",
      isCollapsed: true
    }
  ]);
  stop();
});

test("a line marker's one target and several are both sent as a list, with a default icon", async () => {
  const { host, stop } = await startFakeHost([
    markersFeature({
      [PROVIDER]: {
        run: () => [
          {
            offset: 0,
            target: {
              path: "/a.md"
            }
          },
          {
            offset: 4,
            icon: "AllIcons.General.Web",
            target: [
              {
                path: "/a.md",
                start: 2
              },
              { path: "/b.md" }
            ]
          },
          { offset: 5 }
        ]
      }
    })
  ]);
  const [one, two, none] = await host.sendMessage(MessageType.LINE_MARKERS, REQUEST);
  assert.equal(one?.icon, "AllIcons.Gutter.ImplementedMethod");
  assert.deepEqual(one?.target, [
    {
      path: "/a.md",
      start: 0,
      end: 0
    }
  ]);
  assert.equal(two?.target?.length, 2);
  assert.equal(none?.target, undefined);
  stop();
});

test("a banner's actions stay in the app, and a click runs the one the user chose", async () => {
  const clicked: string[] = [];
  const { host, stop } = await startFakeHost([
    bannerFeature({
      [PROVIDER]: {
        run: () => ({
          message: "Mind the gap",
          status: "warning",
          actions: [
            {
              title: "Fix",
              onClick: () => clicked.push("fix")
            },
            {
              title: "Ignore",
              onClick: () => clicked.push("ignore")
            }
          ]
        })
      }
    })
  ]);
  const [banner] = await host.sendMessage(MessageType.BANNER, REQUEST);
  assert.deepEqual(banner?.actions, [{ title: "Fix" }, { title: "Ignore" }]);
  assert.equal(banner?.isDismissible, false);
  await host.sendMessage(MessageType.BANNER_ACTION_CLICKED, {
    bannerId: banner?.bannerId ?? "",
    actionIndex: 1
  });
  await host.sendMessage(MessageType.BANNER_ACTION_CLICKED, {
    bannerId: "gone",
    actionIndex: 0
  });
  assert.deepEqual(clicked, ["ignore"]);
  stop();
});

test("a provider that returns nothing shows no banner", async () => {
  const { host, stop } = await startFakeHost([
    bannerFeature({
      [PROVIDER]: {
        run: () => null
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(MessageType.BANNER, REQUEST), []);
  stop();
});
