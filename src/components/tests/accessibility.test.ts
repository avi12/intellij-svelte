import assert from "node:assert/strict";
import { test } from "node:test";

import Named from "#src/components/fixtures/Named.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { findUnnamedWidgets, NAMED_TAGS } from "#src/testing/accessibility.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Named";
/** The tags the user does not operate: a container, a picture, a title of something else or a passing display. */
const UNNAMED_TAGS: ReadonlySet<Tag> = new Set([
  Tag.PANEL,
  Tag.REVEAL,
  Tag.LABEL,
  Tag.SCROLL_PANE,
  Tag.SPLITTER,
  Tag.TABS,
  Tag.TAB,
  Tag.SEPARATOR,
  Tag.PROGRESS_BAR,
  Tag.SPINNER,
  Tag.HTML_PANE,
  Tag.POPUP,
  Tag.TOOLTIP,
  Tag.CELL,
  Tag.DIALOG,
  Tag.TOOLBAR
]);

test("every tag is decided: the user operates it and it needs a name, or it does not", () => {
  const decided = new Set([...NAMED_TAGS, ...UNNAMED_TAGS]);
  assert.deepEqual(
    Object.values(Tag).filter(tag => !decided.has(tag)),
    []
  );
  assert.deepEqual(
    [...NAMED_TAGS].filter(tag => UNNAMED_TAGS.has(tag)),
    []
  );
});

test("an element the user operates with no label, text, tooltip, placeholder or icon is reported", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Named
    }
  });
  await ide.openSurface(SURFACE);
  const unnamed = findUnnamedWidgets(ide.ops);
  assert.deepEqual(
    unnamed.map(({ tag }) => tag),
    [Tag.TEXT_FIELD]
  );
  await ide.stop();
});

test("a label reaches the host as an attribute", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Named
    }
  });
  await ide.openSurface(SURFACE);
  const labels = ide.ops.flatMap(operation => {
    const isLabel = operation.op === OpKind.SET && operation.name === "label";
    return isLabel ? [operation.value] : [];
  });
  assert.deepEqual(labels, ["Recent chats", "Files"]);
  await ide.stop();
});

test("a plugin's own element with no words is found, and one given a label is not", () => {
  const create = {
    op: OpKind.CREATE,
    id: 1,
    tag: Tag.BUTTON
  } as const;
  assert.deepEqual(findUnnamedWidgets([create]), [
    {
      id: 1,
      tag: Tag.BUTTON
    }
  ]);
  assert.deepEqual(
    findUnnamedWidgets([
      create,
      {
        op: OpKind.SET,
        id: 1,
        name: "label",
        value: "Run"
      }
    ]),
    []
  );
  assert.deepEqual(
    findUnnamedWidgets([
      create,
      {
        op: OpKind.SET,
        id: 1,
        name: "label",
        value: "Run"
      },
      {
        op: OpKind.UNSET,
        id: 1,
        name: "label"
      }
    ]),
    [
      {
        id: 1,
        tag: Tag.BUTTON
      }
    ]
  );
});
