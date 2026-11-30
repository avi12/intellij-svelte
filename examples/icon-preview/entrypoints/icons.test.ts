import assert from "node:assert/strict";
import { test } from "node:test";

import { runProvider } from "intellij-svelte/testing";

import { completion } from "./icons.completion.ts";
import { hover } from "./icons.hover.ts";
import { inlays } from "./icons.inlays.ts";

const PNG = "iVBORw0KGgo=";
const answers = {
  readIcon: () => ({ png: PNG }),
  readProjectInfo: () => ({
    name: "demo",
    basePath: "/project"
  })
};

test("an inlay follows each icon name, drawn by the host", async () => {
  const text = 'a = "AllIcons.Actions.Copy";\nb = AllIcons.General.Add;';
  const found = await runProvider({
    kind: "inlays",
    provider: inlays,
    document: {
      text
    },
    answers
  });
  assert.deepEqual(
    found.map(({ offset, width, height }) => [offset, width, height]),
    [
      [text.indexOf('";') + 1, 16, 16],
      [text.length - 1, 16, 16]
    ]
  );
});

test("the hover shows the icon large with the class that holds it", async () => {
  const text = '"AllIcons.Actions.Copy"';
  const shown = await runProvider({
    kind: "hover",
    provider: hover,
    document: {
      text,
      offset: 5
    },
    answers
  });
  assert.ok(shown);
  assert.match(shown.html, /com\.intellij\.icons\.AllIcons\$Actions#Copy/u);
  assert.match(shown.html, /data:image\/png;base64,/u);
});

test("completion offers the icon names after the typed start, each with its icon", async () => {
  const text = 'x = "AllIcons.Actions.Cop';
  const { items, images } = await runProvider({
    kind: "completion",
    provider: completion,
    document: {
      text
    },
    answers
  });
  assert.ok(items.length > 0);
  assert.ok(items.every(item => item.label.startsWith("AllIcons.Actions.Cop") && item.imageId !== undefined));
  assert.deepEqual(
    Object.keys(images),
    items.map(({ label }) => label)
  );
});
