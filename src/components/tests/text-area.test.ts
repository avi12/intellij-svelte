import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import Submit from "#src/components/fixtures/Submit.svelte";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Submit";

test("a text area with onsubmit asks for Enter to submit, and focus() names its element", async () => {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Submit
    }
  });
  const focused: unknown[] = [];
  ide.host.onMessage(RenderingMessageType.FOCUS_ELEMENT, ({ data }) => {
    focused.push(data);
  });
  await ide.openSurface(SURFACE);
  const flags = ide.ops.flatMap(operation => {
    const isSubmitFlag = operation.op === OpKind.SET && operation.name === "isSubmittedOnEnter";
    return isSubmitFlag ? [operation] : [];
  });
  const submitting = flags.find(({ value }) => value === true);
  assert.ok(submitting);
  await ide.fireEvent({
    id: submitting.id,
    name: "submit",
    payload: {
      value: "hi"
    }
  });
  await delay(0);
  assert.ok(ide.ops.some(operation => operation.op === OpKind.SET && operation.value === "sent hi"));
  assert.deepEqual(focused, [{ id: submitting.id }]);
  await ide.stop();
});
