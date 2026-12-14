import assert from "node:assert/strict";
import { test } from "node:test";

import { toPreviewItems } from "#src/app/features/language/markers/preview-items.js";
import { previewsFeature } from "#src/app/features/language/markers/previews.js";
import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { previewItemsSchema } from "#src/protocol/areas/language/insight/previews.js";
import { PreviewsMessageType } from "#src/protocol/areas/language/insight/previews.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import type { EditorPreviewsController, EditorPreviewsOptions } from "./previews.ts";
import { PREVIEW_ACTIVITY_CLASS, previewsKind } from "./previews.ts";

const DOCUMENT = {
  provider: "flags",
  path: "/a.md",
  languageId: "markdown",
  text: "on off",
  version: 1
};

const ANSWERS = { refreshProviders: () => undefined };
const TODO_STYLE = {
  background: "#ffaa0022",
  stripeColor: "#ffaa00"
};

test("a previews entrypoint starts the host's activity and lists its files", async () => {
  const planned = await bindKind(previewsKind).plan({
    entrypoints: [
      {
        kind: "previews",
        name: "flags",
        file: "/app/entrypoints/flags.previews.ts"
      }
    ],
    config: configSchema.parse({
      manifest: {
        id: "com.example.flags",
        name: "Flags",
        vendor: {
          name: "Example"
        },
        description: "Flags."
      }
    }),
    exportsOf: () =>
      Promise.resolve({
        previews: {
          filePatterns: ["*.md"],
          find: () => []
        }
      })
  });
  assert.match(planned.pluginXml.extensions?.join("") ?? "", new RegExp(PREVIEW_ACTIVITY_CLASS, "u"));
  assert.match(planned.hostProperties["previews"] ?? "", /"filePatterns":\["\*\.md"\]/u);
});

test("a preview takes its type's style under its own, and a range outside the text is dropped", () => {
  const items = toPreviewItems({
    previews: [
      {
        range: {
          start: 0,
          end: 2
        },
        type: "todo",
        placement: "range",
        renderOptions: {
          gutterColor: "#00ff00"
        }
      },
      {
        range: {
          start: 3,
          end: 6
        },
        color: "#ff0000",
        hover: "red"
      },
      {
        range: {
          start: 4,
          end: 99
        },
        text: "!"
      }
    ],
    types: new Map([["todo", TODO_STYLE]]),
    length: 6,
    hasHover: false
  });
  assert.deepEqual(items, [
    {
      start: 0,
      end: 2,
      placement: "range",
      style: {
        ...TODO_STYLE,
        gutterColor: "#00ff00"
      }
    },
    {
      start: 3,
      end: 6,
      placement: "before",
      color: "#ff0000"
    }
  ]);
  assert.ok(previewItemsSchema.safeParse(items).success);
});

test("the controller turns previews off, clears and refreshes them, and asks the host to draw again", async () => {
  let controller: EditorPreviewsController | undefined;
  const flags: EditorPreviewsOptions = {
    filePatterns: ["*.md"],
    find: ({ text }) => [
      {
        range: {
          start: 0,
          end: text.indexOf(" ")
        },
        text: "⚑",
        hover: "flag"
      }
    ],
    onPreviews(given) {
      controller = given;
    }
  };
  const ide = await createFakeIde({
    features: [previewsFeature({ flags })],
    answers: ANSWERS
  });
  function ask() {
    return ide.host.sendMessage(PreviewsMessageType.PREVIEWS, DOCUMENT);
  }

  assert.deepEqual(await ask(), [
    {
      start: 0,
      end: 2,
      placement: "before",
      text: "⚑",
      hover: "flag"
    }
  ]);
  assert.ok(controller !== undefined);
  assert.deepEqual([...controller.types.keys()], ["default"]);

  controller.enabled = false;
  assert.deepEqual(await ask(), []);
  controller.enabled = true;
  controller.clear(DOCUMENT);
  assert.deepEqual(await ask(), []);
  controller.refresh(DOCUMENT);
  assert.equal((await ask()).length, 1);
  controller.clear();
  controller.refresh({ path: DOCUMENT.path });
  assert.equal((await ask()).length, 1);
  assert.deepEqual(await controller.previewsOf(DOCUMENT), await flags.find(DOCUMENT, { hasHover: true }));

  const refreshes = ide.sent(ProvidersMessageType.REFRESH_PROVIDERS);
  assert.equal(refreshes.length, 6);
  assert.deepEqual(refreshes[0], { kind: ProviderKind.PREVIEWS });
});

test("a provider replaced by a hot swap is detached from its change event, and the new one attached", async () => {
  const listeners = new Set<() => void>();
  function onDidChange(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  const providers: Record<string, EditorPreviewsOptions> = {
    flags: {
      filePatterns: ["*.md"],
      find: () => [],
      onDidChange
    }
  };
  const ide = await createFakeIde({
    features: [previewsFeature(providers)],
    answers: ANSWERS
  });
  await ide.host.sendMessage(PreviewsMessageType.PREVIEWS, DOCUMENT);
  assert.equal(listeners.size, 1);

  providers["flags"] = {
    filePatterns: ["*.md"],
    find: () => [
      {
        range: {
          start: 0,
          end: 1
        },
        text: "x"
      }
    ],
    onDidChange
  };
  assert.equal((await ide.host.sendMessage(PreviewsMessageType.PREVIEWS, DOCUMENT)).length, 1);
  assert.equal(listeners.size, 1);

  for (const listener of listeners) {
    listener();
  }
  await ide.host.sendMessage(PreviewsMessageType.PREVIEWS, DOCUMENT);
  assert.deepEqual(ide.sent(ProvidersMessageType.REFRESH_PROVIDERS).at(-1), { kind: ProviderKind.PREVIEWS });
});
