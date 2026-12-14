import assert from "node:assert/strict";
import { test } from "node:test";

import { completionFeature } from "#src/app/features/language/completion/completion.js";
import { CompletionMessageType } from "#src/protocol/areas/language/completion/completion.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

test("complete replaces the word that ends at the caret with the label, unless the item says otherwise", async () => {
  const { host, stop } = await startFakeHost([
    completionFeature({
      [PROVIDER]: {
        run: ({ offset }) => [
          { label: "help" },
          {
            label: "hello()",
            insertText: "hello",
            replaceStart: 0,
            replaceEnd: offset + 2,
            detail: "greeting",
            documentation: "<b>hi</b>"
          }
        ]
      }
    })
  ]);
  const { items } = await host.sendMessage(CompletionMessageType.COMPLETE, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 7
  });
  assert.deepEqual(items, [
    {
      label: "help",
      insertText: "help",
      replaceStart: 4,
      replaceEnd: 7
    },
    {
      label: "hello()",
      insertText: "hello",
      replaceStart: 0,
      replaceEnd: 9,
      detail: "greeting",
      documentation: "<b>hi</b>"
    }
  ]);
  stop();
});

test("complete sends each picture once: equal inline images share an id, and ids a provider chose are kept", async () => {
  const folder = { svg: '<svg id="folder"/>' };
  const file = { svg: '<svg id="file"/>' };
  const { host, stop } = await startFakeHost([
    completionFeature({
      [PROVIDER]: {
        run: () => ({
          images: {
            chosen: file
          },
          items: [
            {
              label: "a",
              image: folder
            },
            {
              label: "b",
              image: folder
            },
            {
              label: "c",
              image: file
            },
            {
              label: "d",
              imageId: "chosen"
            },
            { label: "e" }
          ]
        })
      }
    })
  ]);
  const { items, images } = await host.sendMessage(CompletionMessageType.COMPLETE, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 7
  });
  assert.deepEqual(
    items.map(({ label, imageId }) => [label, imageId]),
    [
      ["a", "image-0"],
      ["b", "image-0"],
      ["c", "chosen"],
      ["d", "chosen"],
      ["e", undefined]
    ]
  );
  assert.deepEqual(images, {
    chosen: file,
    "image-0": folder
  });
  assert.ok(items.every(item => !("image" in item)));
  stop();
});

test("a suggestion that enriches the IDE's own row keeps its flag on the wire", async () => {
  const { host, stop } = await startFakeHost([
    completionFeature({
      [PROVIDER]: {
        run: () => [
          {
            label: "a",
            enrich: true,
            documentation: "<b>a</b>"
          },
          { label: "b" }
        ]
      }
    })
  ]);
  const { items } = await host.sendMessage(CompletionMessageType.COMPLETE, {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 7
  });
  assert.deepEqual(
    items.map(({ label, enrich }) => [label, enrich]),
    [
      ["a", true],
      ["b", undefined]
    ]
  );
  stop();
});
