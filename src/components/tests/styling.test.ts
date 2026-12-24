import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { z } from "zod";

import ScopedParent from "#src/components/fixtures/ScopedParent.svelte";
import Styled from "#src/components/fixtures/Styled.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { applyTheme } from "#src/web-apis/page/match-media.js";

const SURFACE = "Styled";
const styleSchema = z.record(z.string(), z.unknown());

afterEach(() => {
  applyTheme({
    isDark: false,
    name: "Light"
  });
});

async function open() {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Styled
    }
  });
  await ide.openSurface(SURFACE);
  const created = ide.ops.filter(operation => operation.op === OpKind.CREATE);
  const form = created.find(({ tag }) => tag === Tag.PANEL);
  const field = created.find(({ tag }) => tag === Tag.TEXT_FIELD);
  const button = created.find(({ tag }) => tag === Tag.BUTTON);
  const label = created.find(({ tag }) => tag === Tag.LABEL);
  assert.ok(form && field && button && label, JSON.stringify(created));

  function styleOf(id: number) {
    const sets = ide.ops.filter(
      operation => operation.op === OpKind.SET && operation.id === id && operation.name === "style"
    );
    const last = sets.at(-1);
    return styleSchema.parse(last?.op === OpKind.SET ? last.value : {});
  }

  return {
    ide,
    form,
    field,
    button,
    label,
    styleOf
  };
}

test("a component's <style> reaches the host as the style attribute of each element, with the cascade applied", async () => {
  const { form, field, button, label, styleOf } = await open();
  assert.deepEqual(styleOf(form.id), {
    display: "flex",
    flexDirection: "column",
    rowGap: 12,
    columnGap: 12,
    paddingTop: 12,
    paddingRight: 12,
    paddingBottom: 12,
    paddingLeft: 12,
    color: "#0000ff"
  });
  assert.deepEqual(styleOf(field.id), {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: "0%",
    color: "#0000ff"
  });
  assert.deepEqual(styleOf(label.id), {
    rowGap: 5,
    columnGap: 5,
    color: "#0000ff"
  });
  assert.deepEqual(styleOf(button.id), {
    marginLeft: 3,
    color: "#0000ff"
  });
});

test("a size reported by the host and a change of theme restyle the elements", async () => {
  const { ide, form, styleOf } = await open();
  const resize = ide.ops.find(operation => operation.op === OpKind.LISTEN && operation.event === "resize");
  assert.equal(resize?.id, form.id);
  await ide.fireEvent({
    id: form.id,
    name: "resize",
    payload: {
      width: 500,
      height: 300
    }
  });
  assert.equal(styleOf(form.id)["paddingTop"], 4);
  await ide.fireEvent({
    id: form.id,
    name: "resize",
    payload: {
      width: 900,
      height: 300
    }
  });
  assert.equal(styleOf(form.id)["paddingTop"], 12);
  assert.equal(styleOf(form.id)["backgroundColor"], undefined);
  applyTheme({
    isDark: true,
    name: "Darcula"
  });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(styleOf(form.id)["backgroundColor"], "#111111");
});

test("a component's <style> is scoped: a rule reaches its own elements, not a child's, except through the class prop", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      Scoped: ScopedParent
    }
  });
  await ide.openSurface("Scoped");
  const created = ide.ops.filter(operation => operation.op === OpKind.CREATE);
  const labels = created.filter(({ tag }) => tag === Tag.LABEL);
  const panels = created.filter(({ tag }) => tag === Tag.PANEL);
  const [parentLabel, childLabel] = labels;
  const childRoot = panels[1];
  assert.ok(parentLabel && childLabel && childRoot, JSON.stringify(created));
  function styleOf(id: number) {
    const last = ide.ops.findLast(
      operation => operation.op === OpKind.SET && operation.id === id && operation.name === "style"
    );
    return styleSchema.parse(last?.op === OpKind.SET ? last.value : {});
  }
  // the parent's `.title` is 4px and the child's is 9px: neither reaches the other's label
  assert.equal(styleOf(parentLabel.id)["rowGap"], 4);
  assert.equal(styleOf(childLabel.id)["rowGap"], 9);
  // `.mine` reaches the child's root through its class prop (an array value), and `:global` escapes the scope
  assert.equal(styleOf(childRoot.id)["paddingTop"], 7);
  assert.equal(styleOf(childLabel.id)["marginTop"], 1);
});
