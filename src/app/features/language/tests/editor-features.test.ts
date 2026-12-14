import assert from "node:assert/strict";
import { test } from "node:test";

import { bannerFeature } from "#src/app/features/language/markers/banner.js";
import { foldingFeature } from "#src/app/features/language/markers/folding.js";
import { markersFeature } from "#src/app/features/language/markers/line-markers.js";
import { routeGutterClick } from "#src/ide/editor/gutter/gutter-clicks.js";
import { BannerMessageType } from "#src/protocol/areas/editor/markers/banner.js";
import { FoldingMessageType } from "#src/protocol/areas/editor/markers/folding.js";
import { LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

const REQUEST = {
  provider: PROVIDER,
  ...DOCUMENT
};

test("a line marker's onClick and menu stay in the app, and a click runs the one it names", async () => {
  const clicked: string[] = [];
  const { host, stop } = await startFakeHost([
    markersFeature({
      [PROVIDER]: {
        run: () => [
          {
            offset: 0,
            label: "Run the note",
            alignment: "right",
            onClick: ({ line }) => clicked.push(`run ${line}`),
            menu: [
              {
                title: "Copy",
                onClick: ({ offset }) => clicked.push(`copy ${offset}`)
              }
            ]
          },
          {
            offset: 4,
            popup: "<b>Hi</b>"
          }
        ]
      }
    })
  ]);
  const [run, popup] = await host.sendMessage(LineMarkersMessageType.LINE_MARKERS, REQUEST);
  assert.equal(run?.alignment, "right");
  assert.equal(run?.label, "Run the note");
  assert.deepEqual(
    run?.menu.map(({ title }) => title),
    ["Copy"]
  );
  assert.equal(popup?.clickId, undefined);
  assert.deepEqual(popup?.popup, {
    html: "<b>Hi</b>",
    images: []
  });
  await routeGutterClick({
    clickId: run?.clickId ?? "",
    path: DOCUMENT.path,
    line: 2,
    offset: 0
  });
  await routeGutterClick({
    clickId: run?.menu[0]?.clickId ?? "",
    path: DOCUMENT.path,
    line: 2,
    offset: 7
  });
  assert.deepEqual(clicked, ["run 2", "copy 7"]);
  stop();
});

test("a line marker given two things to do on a click is refused, naming the fix", async () => {
  const { host, stop } = await startFakeHost([
    markersFeature({
      [PROVIDER]: {
        run: () => [
          {
            offset: 0,
            popup: "<b>Hi</b>",
            onClick: () => undefined
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(LineMarkersMessageType.LINE_MARKERS, REQUEST), []);
  stop();
});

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
  assert.deepEqual(await host.sendMessage(FoldingMessageType.FOLDING_RANGES, REQUEST), [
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
  const [one, two, none] = await host.sendMessage(LineMarkersMessageType.LINE_MARKERS, REQUEST);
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
  const [banner] = await host.sendMessage(BannerMessageType.BANNER, REQUEST);
  assert.deepEqual(banner?.actions, [{ title: "Fix" }, { title: "Ignore" }]);
  assert.equal(banner?.isDismissible, false);
  await host.sendMessage(BannerMessageType.BANNER_ACTION_CLICKED, {
    bannerId: banner?.bannerId ?? "",
    actionIndex: 1
  });
  await host.sendMessage(BannerMessageType.BANNER_ACTION_CLICKED, {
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
  assert.deepEqual(await host.sendMessage(BannerMessageType.BANNER, REQUEST), []);
  stop();
});
