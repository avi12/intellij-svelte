import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { HighlighterLayer } from "#src/protocol/areas/editor/markers/decorations.js";
import type { AddHighlighters } from "#src/protocol/areas/editor/markers/decorations.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { addHighlighters } from "./decorations.ts";
import type { HighlightersOptions } from "./decorations.ts";
import { routeHighlighterClick } from "./highlighter-clicks.ts";

const PATH = "C:/project/notes.txt";

async function startHighlightingHost() {
  const { host, stop } = await createFakeIde();
  const added: AddHighlighters[] = [];
  const removed: number[] = [];
  host.onMessage(MessageType.ADD_HIGHLIGHTERS, ({ data }) => {
    added.push(data);
    return { highlighterId: added.length };
  });
  host.onMessage(MessageType.REMOVE_HIGHLIGHTERS, ({ data: { highlighterId } }) => {
    removed.push(highlighterId);
  });
  return {
    added,
    removed,
    stop
  };
}

test("line and offset ranges travel in one style, and the handle removes them once", async () => {
  const { added, removed, stop } = await startHighlightingHost();
  const highlighters: HighlightersOptions = {
    path: PATH,
    ranges: [
      {
        startLine: 2,
        endLine: 4
      },
      {
        start: 10,
        end: 18
      }
    ],
    style: {
      background: "#ffcc0033",
      gutterColor: "Link.activeForeground",
      layer: HighlighterLayer.SELECTION
    }
  };
  const handle = await addHighlighters(highlighters);
  assert.deepEqual(added, [highlighters]);
  await handle.remove();
  await handle.remove();
  assert.deepEqual(removed, [1]);
  stop();
  await delay(0);
  assert.deepEqual(removed, [1]);
});

test("a range that ends before it starts is refused", async () => {
  const { added, stop } = await startHighlightingHost();
  await assert.rejects(
    addHighlighters({
      path: PATH,
      ranges: [
        {
          startLine: 4,
          endLine: 2
        }
      ]
    })
  );
  assert.deepEqual(added, []);
  stop();
});

test("highlighters still shown when the plugin stops are removed", async () => {
  const { removed, stop } = await startHighlightingHost();
  const first = await addHighlighters({
    path: PATH,
    ranges: [],
    style: {}
  });
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {}
  });
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {}
  });
  await first.remove();
  stop();
  await delay(0);
  assert.deepEqual(removed, [1, 3, 2]);
});

test("a stripeColor reaches the host untouched, for the overview ruler", async () => {
  const { added, stop } = await startHighlightingHost();
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {
      stripeColor: "#00e5ff"
    }
  });
  assert.deepEqual(
    added.map(({ style }) => style),
    [{ stripeColor: "#00e5ff" }]
  );
  stop();
});

test("a line status is the theme's colour for it, and an explicit gutter colour wins", async () => {
  const { added, stop } = await startHighlightingHost();
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {
      lineStatus: "added"
    }
  });
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {
      lineStatus: "deleted",
      gutterColor: "#ff0000"
    }
  });
  assert.deepEqual(
    added.map(({ style }) => style),
    [{ gutterColor: "ADDED_LINES_COLOR" }, { gutterColor: "#ff0000" }]
  );
  stop();
});

test("a gutter icon travels as a name or a picture, and a pressed icon reaches only its own handler", async () => {
  const { added, stop } = await startHighlightingHost();
  const pressed: number[] = [];
  await addHighlighters({
    path: PATH,
    ranges: [
      {
        startLine: 3,
        endLine: 3
      }
    ],
    style: {
      gutterIcon: "AllIcons.General.Warning",
      tooltip: "Check",
      onClick: ({ line }) => pressed.push(line)
    }
  });
  await addHighlighters({
    path: PATH,
    ranges: [],
    style: {
      gutterIcon: "AllIcons.General.Error"
    }
  });
  assert.deepEqual(added[0]?.style, {
    gutterIcon: "AllIcons.General.Warning",
    tooltip: "Check",
    isClickable: true
  });
  assert.deepEqual(added[1]?.style, { gutterIcon: "AllIcons.General.Error" });
  routeHighlighterClick({
    highlighterId: 1,
    line: 3
  });
  routeHighlighterClick({
    highlighterId: 2,
    line: 9
  });
  assert.deepEqual(pressed, [3]);
  stop();
});

test("a gutter icon that is neither the IDE's nor an image names the fix", async () => {
  const { stop } = await startHighlightingHost();
  await assert.rejects(
    addHighlighters({
      path: PATH,
      ranges: [],
      style: {
        gutterIcon: "icons/mark.txt"
      }
    }),
    /AllIcons/u
  );
  stop();
});
