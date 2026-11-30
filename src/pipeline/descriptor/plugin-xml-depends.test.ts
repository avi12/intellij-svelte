import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { JCEF_MODULE, PLATFORM_MODULE } from "#src/pipeline/host/host-contract.js";

import { renderPluginXml } from "./plugin-xml.ts";

function xmlOf(required: readonly string[] = []) {
  const { manifest } = configSchema.parse({
    manifest: {
      id: "com.example.pages",
      name: "Pages",
      vendor: {
        name: "Example"
      },
      description: "Shows pages."
    }
  });
  return renderPluginXml({
    manifest,
    version: "1.2.3",
    plan: [],
    required
  });
}

test("a plugin that needs nothing beside the platform depends on the platform alone", () => {
  assert.deepEqual(xmlOf(undefined).match(/<depends>[^<]+<\/depends>/gu), [`<depends>${PLATFORM_MODULE}</depends>`]);
});

test("what the components need is declared after the platform", () => {
  assert.deepEqual(xmlOf([JCEF_MODULE]).match(/<depends>[^<]+<\/depends>/gu), [
    `<depends>${PLATFORM_MODULE}</depends>`,
    `<depends>${JCEF_MODULE}</depends>`
  ]);
});

test("a plain id is a required dependency of the declarative part", () => {
  const { declarative } = configSchema.parse({
    manifest: {
      id: "com.example.a",
      name: "A",
      vendor: {
        name: "E"
      },
      description: "d"
    },
    declarative: {
      depends: [
        "com.intellij.modules.json",
        {
          plugin: "com.intellij.css",
          isOptional: true
        }
      ]
    }
  });
  assert.deepEqual(
    declarative?.depends?.map(({ plugin, isOptional }) => ({
      plugin,
      isOptional
    })),
    [
      {
        plugin: "com.intellij.modules.json",
        isOptional: false
      },
      {
        plugin: "com.intellij.css",
        isOptional: true
      }
    ]
  );
});
