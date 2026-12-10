import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { JCEF_MODULE, OPTIONAL_DESCRIPTOR, PLATFORM_MODULE } from "#src/pipeline/host/host-contract.js";
import { withOptionalDependencies } from "#src/toolchain/descriptor/descriptor.js";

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

test("the browser a web view needs is optional, so an IDE without one still loads the plugin", () => {
  assert.deepEqual(xmlOf([JCEF_MODULE]).match(/<depends[^>]*>[^<]+<\/depends>/gu), [
    `<depends>${PLATFORM_MODULE}</depends>`,
    `<depends optional="true" config-file="${OPTIONAL_DESCRIPTOR}">${JCEF_MODULE}</depends>`
  ]);
});

// The same in an IDE without JCEF: the link is there from the start, whether a web view is or not
test("a development descriptor is the same with and without a web view, so adding one swaps live", () => {
  function developmentXml(required: readonly string[]) {
    return withOptionalDependencies({
      pluginXml: xmlOf(required),
      plugins: []
    });
  }

  assert.equal(developmentXml([JCEF_MODULE]), developmentXml([]));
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
