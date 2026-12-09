import assert from "node:assert/strict";
import { test } from "node:test";

import { surroundFeature } from "#src/app/features/language/editing/surround.js";
import { templateFunctionsFeature } from "#src/app/features/language/editing/template-functions.js";
import { hierarchyFeature } from "#src/app/features/language/hierarchy.js";
import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { HierarchyStep } from "#src/protocol/areas/language/insight/hierarchy.js";
import { MessageType } from "#src/protocol/names/message-type.js";

const ITEM = {
  name: "main",
  path: DOCUMENT.path,
  offset: 0
};

test("a surround template is given the selection and its text takes its place", async () => {
  const { host, stop } = await startFakeHost([
    surroundFeature({
      [PROVIDER]: {
        templates: {
          block: {
            description: "{ }",
            run: ({ selection, start }) => `{${selection}@${start}}`
          }
        }
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 3,
    key: "block",
    start: 0,
    expression: "say"
  };
  assert.deepEqual(await host.sendMessage(MessageType.EXPAND_SURROUND, request), { text: "{say@0}" });
  stop();
});

test("a template function answers with its text, or null for one that is gone", async () => {
  const { host, stop } = await startFakeHost([
    templateFunctionsFeature({
      [PROVIDER]: {
        functions: {
          shout: {
            run: ({ args: [text = ""] }) => text.toUpperCase()
          }
        }
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    name: "shout",
    args: ["hi"]
  };
  assert.equal(await host.sendMessage(MessageType.TEMPLATE_FUNCTION, request), "HI");
  assert.equal(
    await host.sendMessage(MessageType.TEMPLATE_FUNCTION, {
      ...request,
      name: "removed"
    }),
    null
  );
  stop();
});

test("a hierarchy answers the root and each step as a list", async () => {
  const { host, stop } = await startFakeHost([
    hierarchyFeature({
      [PROVIDER]: {
        prepare: () => ITEM,
        call: {
          incoming: item => [
            {
              ...item,
              name: `caller of ${item.name}`
            }
          ],
          outgoing: () => null
        }
      }
    })
  ]);
  assert.deepEqual(
    await host.sendMessage(MessageType.HIERARCHY, {
      provider: PROVIDER,
      ...DOCUMENT,
      offset: 0,
      step: HierarchyStep.PREPARE
    }),
    [ITEM]
  );
  async function step(wanted: "incoming" | "outgoing" | "subtypes") {
    return host.sendMessage(MessageType.HIERARCHY, {
      provider: PROVIDER,
      step: wanted,
      item: ITEM
    });
  }

  assert.deepEqual(
    (await step(HierarchyStep.INCOMING)).map(({ name }) => name),
    ["caller of main"]
  );
  assert.deepEqual(await step(HierarchyStep.OUTGOING), []);
  assert.deepEqual(await step(HierarchyStep.SUBTYPES), []);
  stop();
});
