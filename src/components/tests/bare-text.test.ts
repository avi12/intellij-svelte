import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import BareText from "#src/components/fixtures/BareText.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "BareText";
const styleSchema = z.object({
  color: z.unknown(),
  paddingTop: z.unknown().optional()
});

async function open() {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: BareText
    }
  });
  await ide.openSurface(SURFACE);

  /** The host's tree as the operations so far leave it. */
  function host() {
    const tags = new Map<number, string>();
    const values = new Map<string, unknown>();
    const children = new Map<number, readonly number[]>();
    for (const operation of ide.ops) {
      if (operation.op === OpKind.CREATE) {
        tags.set(operation.id, operation.tag);
      } else if (operation.op === OpKind.SET) {
        values.set(`${operation.id} ${operation.name}`, operation.value);
      } else if (operation.op === OpKind.CHILDREN) {
        children.set(operation.id, operation.children);
      } else if (operation.op === OpKind.DISPOSE) {
        tags.delete(operation.id);
      }
    }

    const [panel] = [...tags].find(([, tag]) => tag === Tag.PANEL) ?? [];
    assert.ok(panel !== undefined);
    function childrenOf(id: number) {
      return children.get(id) ?? [];
    }

    function textsOf(id: number) {
      return childrenOf(id).map(child => {
        const text = String(values.get(`${child} text`) ?? "");
        return `${tags.get(child)}:${text}`;
      });
    }

    return {
      panel,
      childrenOf,
      textsOf,
      styleOf: (id: number) => styleSchema.parse(values.get(`${id} style`))
    };
  }

  async function press(index: number) {
    const { panel, childrenOf } = host();
    const id = childrenOf(panel).at(index);
    assert.ok(id !== undefined);
    await ide.fireEvent({
      id,
      name: "click"
    });
  }

  return {
    ide,
    host,
    press
  };
}

test("bare text is a child in place, follows its state, and comes and goes", async () => {
  const { ide, host, press } = await open();
  const first = host();
  assert.deepEqual(first.textsOf(first.panel), [
    "label:Hello ",
    "label:world",
    "label: and goodbye ",
    "button:Rename",
    "button:"
  ]);
  const composed = first.childrenOf(first.panel).at(-1) ?? 0;
  assert.deepEqual(first.textsOf(composed), ["label:Icon", "label: Toggle world"]);

  await press(-2);
  const renamed = host();
  assert.deepEqual(renamed.textsOf(composed), ["label:Icon", "label: Toggle there"]);

  await press(-1);
  const hidden = host();
  assert.deepEqual(hidden.textsOf(hidden.panel), ["label:Hello ", "label:there", "button:Rename", "button:"]);

  await press(-1);
  const shown = host();
  assert.equal(shown.textsOf(shown.panel)[2], "label: and goodbye ");
  await ide.stop();
});

test("bare text inherits its parent's style and no selector matches it", async () => {
  const { ide, host } = await open();
  const { panel, childrenOf, styleOf } = host();
  const [text = 0, label = 0] = childrenOf(panel);
  assert.equal(styleOf(text).color, styleOf(panel).color);
  assert.equal(styleOf(text).paddingTop, undefined);
  assert.equal(styleOf(label).paddingTop, 4);
  await ide.stop();
});
