import assert from "node:assert/strict";
import test from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import {
  BACKSPACE_HANDLER_CLASS,
  ENTER_HANDLER_CLASS,
  TYPED_HANDLER_CLASS,
  TYPING_PROPERTY,
  typingKind
} from "./typing.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.typing",
    name: "Typing",
    version: "1.0.0",
    vendor: {
      name: "Example"
    },
    description: "Typing."
  }
});

function plan(options: unknown) {
  return bindKind(typingKind).plan({
    entrypoints: [
      {
        kind: "typing",
        name: "notes",
        file: "/app/notes.typing.ts"
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ typing: options })
  });
}

test("typing: the rules are data for the host, and only an onTyped goes to Node", async () => {
  const { hostProperties, pluginXml, entryModule } = await plan({
    filePatterns: ["*.md"],
    onEnterRules: [
      {
        beforeText: /^> /i,
        appendText: "> "
      }
    ]
  });
  assert.deepEqual(JSON.parse(hostProperties[TYPING_PROPERTY] ?? ""), [
    {
      provider: "notes",
      filePatterns: ["*.md"],
      autoClosingPairs: [],
      replacements: [],
      onEnterRules: [
        {
          beforeText: "(?iu)^> ",
          appendText: "> "
        }
      ],
      triggerCharacters: "",
      hasOnTyped: false
    }
  ]);
  assert.deepEqual(pluginXml.extensions, [
    `<typedHandler implementation="${TYPED_HANDLER_CLASS}"/>`,
    `<backspaceHandlerDelegate implementation="${BACKSPACE_HANDLER_CLASS}"/>`,
    `<enterHandlerDelegate implementation="${ENTER_HANDLER_CLASS}"/>`
  ]);
  assert.deepEqual(entryModule, {});
});

test("typing: a flag the IDE cannot run and an empty file say the fix", async () => {
  await assert.rejects(
    plan({
      filePatterns: ["*.md"],
      onEnterRules: [
        {
          beforeText: /a/m,
          appendText: "a"
        }
      ]
    }),
    /flags i and u only/u
  );
  await assert.rejects(plan({ filePatterns: ["*.md"] }), /at least one of/u);
});

test("typing: a beforeText Java reads differently fails the build, naming the file", async () => {
  await assert.rejects(
    plan({
      filePatterns: ["*.md"],
      onEnterRules: [
        {
          beforeText: /^(>)\1 /,
          appendText: "> "
        }
      ]
    }),
    /\/app\/notes\.typing\.ts[\s\S]*backreference[\s\S]*beforeText/u
  );
});
