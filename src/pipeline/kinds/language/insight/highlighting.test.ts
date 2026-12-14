import assert from "node:assert/strict";
import { test } from "node:test";

import { highlightingFeature } from "#src/app/features/language/highlighting.js";
import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { HighlightingMessageType } from "#src/protocol/areas/language/insight/highlighting.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { FontStyle } from "#src/theme/types.js";

import { highlightingKind, styleKey } from "./highlighting.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.notes",
    name: "Notes",
    vendor: {
      name: "Example"
    },
    description: "Helps with notes."
  }
});

function plan(options: Readonly<Record<string, unknown>>) {
  return bindKind(highlightingKind).plan({
    entrypoints: [
      {
        kind: "highlighting",
        name: "tasks",
        file: "/app/entrypoints/tasks.highlighting.ts"
      }
    ],
    config: CONFIG,
    exportsOf: () => Promise.resolve({ highlighting: options })
  });
}

test("a style's key names the plugin, the provider, the style and the key it inherits from", () => {
  assert.equal(
    styleKey({
      pluginId: "p",
      provider: "tasks",
      style: "done",
      inheritsFrom: "DEFAULT_LINE_COMMENT"
    }),
    "p.tasks.done.DEFAULT_LINE_COMMENT"
  );
  assert.equal(
    styleKey({
      pluginId: "p",
      provider: "tasks",
      style: "open",
      inheritsFrom: undefined
    }),
    "p.tasks.open"
  );
});

test("highlighting declares the annotator and the color page, and lists its styles for the host", async () => {
  const planned = await plan({
    filePatterns: ["*.todo"],
    styles: {
      doneTask: {
        inheritsFrom: "DEFAULT_LINE_COMMENT",
        fontStyle: FontStyle.ITALIC
      },
      openTask: {
        displayName: "Open task",
        foreground: "light-dark(#202020, #e0e0e0)"
      }
    },
    run: () => []
  });
  const xml = planned.pluginXml.extensions?.join("") ?? "";
  assert.match(xml, /externalAnnotator language="" implementationClass="[\w.]+HostHighlightingAnnotator"/u);
  assert.match(xml, /colorSettingsPage implementation="[\w.]+HostHighlightingColorPage"/u);
  const entries: {
    displayName: string;
    styles: {
      name: string;
      key: string;
      displayName: string;
    }[];
  }[] = JSON.parse(planned.hostProperties["highlighting"] ?? "[]");
  const [entry] = entries;
  assert.equal(entry?.displayName, "Notes");
  assert.deepEqual(
    entry?.styles.map(({ name, key, displayName }) => [name, key, displayName]),
    [
      ["doneTask", "com.example.notes.tasks.doneTask.DEFAULT_LINE_COMMENT", "Done task"],
      ["openTask", "com.example.notes.tasks.openTask", "Open task"]
    ]
  );
});

test("without styles there is no color page; a style's name is one word", async () => {
  const bare = await plan({
    filePatterns: ["*.todo"],
    run: () => []
  });
  assert.doesNotMatch(bare.pluginXml.extensions?.join("") ?? "", /colorSettingsPage/u);
  await assert.rejects(
    plan({
      filePatterns: ["*.todo"],
      styles: {
        "two words": {}
      },
      run: () => []
    }),
    /one word/u
  );
});

test("the feature answers the host with the stretches a provider paints", async () => {
  const ide = await createFakeIde({
    features: [
      highlightingFeature({
        tasks: {
          styles: {
            doneTask: {}
          },
          run: ({ text }) => [
            {
              start: 0,
              end: text.indexOf(" "),
              style: "doneTask"
            },
            {
              start: 2,
              end: 6,
              style: "DEFAULT_KEYWORD"
            }
          ]
        },
        quiet: {
          run: () => undefined
        },
        typo: {
          run: () => [
            {
              start: 0,
              end: 1,
              style: "doneTsak"
            }
          ]
        }
      })
    ]
  });
  const document = {
    provider: "tasks",
    path: "/a.todo",
    languageId: "text",
    text: "x done",
    version: 1
  };
  assert.deepEqual(await ide.host.sendMessage(HighlightingMessageType.HIGHLIGHTING, document), [
    {
      start: 0,
      end: 1,
      style: "doneTask"
    },
    {
      start: 2,
      end: 6,
      style: "DEFAULT_KEYWORD"
    }
  ]);
  assert.deepEqual(
    await ide.host.sendMessage(HighlightingMessageType.HIGHLIGHTING, {
      ...document,
      provider: "quiet"
    }),
    []
  );
  assert.deepEqual(
    await ide.host.sendMessage(HighlightingMessageType.HIGHLIGHTING, {
      ...document,
      provider: "typo"
    }),
    []
  );
});
