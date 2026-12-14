import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { spellingKind } from "#src/pipeline/kinds/language/spelling.js";
import { SpellingMessageType } from "#src/protocol/areas/language/insight/spelling.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { spellingFeature } from "./spelling.ts";

const DOCUMENT = {
  provider: "prose",
  path: "/a.md",
  languageId: "markdown",
  text: "see `teh` here",
  version: 1
};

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
  return bindKind(spellingKind).plan({
    entrypoints: [
      {
        kind: spellingKind.kind,
        name: "prose",
        file: "/app/entrypoints/prose.spelling.ts"
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ spelling: options })
  });
}

test("spellingRanges answers the provider's stretches, with defaults filled in", async () => {
  const ide = await createFakeIde({
    features: [
      spellingFeature({
        prose: {
          run: () => ({
            ignore: [
              {
                start: 4,
                end: 9
              }
            ]
          })
        },
        broken: {
          run() {
            throw new Error("boom");
          }
        }
      })
    ]
  });
  assert.deepEqual(await ide.host.sendMessage(SpellingMessageType.SPELLING_RANGES, DOCUMENT), {
    check: null,
    ignore: [
      {
        start: 4,
        end: 9
      }
    ]
  });
  const { error } = console;
  console.error = () => undefined;
  try {
    assert.deepEqual(
      await ide.host.sendMessage(SpellingMessageType.SPELLING_RANGES, {
        ...DOCUMENT,
        provider: "broken"
      }),
      {
        check: null,
        ignore: []
      }
    );
  } finally {
    console.error = error;
  }
  await ide.stop();
});

test("words alone need no run: they become the dictionary, and the entry imports nothing", async () => {
  const { entryModule, hostProperties, pluginXml } = await plan({ words: ["svelte", "runes", "svelte"] });
  assert.deepEqual(entryModule, {});
  assert.deepEqual(hostProperties, { spellingWords: '["runes","svelte"]' });
  const extensions = pluginXml.extensions?.join("") ?? "";
  assert.match(extensions, /runtimeDictionaryProvider implementation="[\w.]+HostDictionaryProvider"/u);
  assert.match(extensions, /postStartupActivity implementation="[\w.]+SpellingStartupActivity"/u);
  assert.deepEqual(pluginXml.dependencies, ["com.intellij.modules.spellchecker"]);
});

test("a run is a provider over its files, asked through spellingFeature", async () => {
  const { entryModule, hostProperties } = await plan({
    filePatterns: ["*.md"],
    run: () => ({})
  });
  assert.deepEqual(entryModule.features, ['spellingFeature({ "prose": spelling0 })']);
  assert.deepEqual(hostProperties, { spelling: '[{"provider":"prose","filePatterns":["*.md"]}]' });
});

test("a spelling entrypoint with nothing to do, or a run with no files, names the fix", async () => {
  await assert.rejects(plan({}), /words, run or both/u);
  await assert.rejects(plan({ run: () => ({}) }), /run needs filePatterns/u);
  await assert.rejects(plan({ words: ["two words"] }), /no spaces/u);
});
