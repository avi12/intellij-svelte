import assert from "node:assert/strict";
import { test } from "node:test";

import Inputs from "#src/components/fixtures/Inputs.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Inputs";

test("a password field and a number field are their own widgets, and report what the user typed", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Inputs
    }
  });
  await ide.openSurface(SURFACE);
  const created = ide.ops.filter(operation => operation.op === OpKind.CREATE);
  const password = created.find(({ tag }) => tag === Tag.PASSWORD_FIELD);
  const number = created.find(({ tag }) => tag === Tag.NUMBER_FIELD);
  assert.ok(password && number, JSON.stringify(created));
  function settings(id: number) {
    const entries: [string, unknown][] = [];
    for (const operation of ide.ops) {
      const isSetOnWidget = operation.op === OpKind.SET && operation.id === id;
      if (isSetOnWidget) {
        entries.push([operation.name, operation.value]);
      }
    }

    return Object.fromEntries(entries);
  }
  assert.deepEqual(settings(number.id), {
    value: 1,
    min: 0.5,
    max: 2,
    step: 0.25
  });
  await ide.fireEvent({
    id: password.id,
    name: "input",
    payload: {
      value: "abc"
    }
  });
  await ide.fireEvent({
    id: number.id,
    name: "input",
    payload: {
      value: 1.5
    }
  });
  const echoed = ide.ops.filter(operation => operation.op === OpKind.SET && operation.value === "3:1.5");
  assert.equal(echoed.length, 1);
  await ide.stop();
});
