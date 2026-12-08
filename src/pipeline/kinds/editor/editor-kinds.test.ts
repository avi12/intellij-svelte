import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev/dev-descriptor.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { BANNER_PROPERTY, BANNER_PROVIDER_CLASS, bannerKind } from "./banner.ts";
import { FOLDING_BUILDER_CLASS, FOLDING_PROPERTY, foldingKind } from "./folding.ts";
import { LINE_MARKER_PROVIDER_CLASS, MARKERS_PROPERTY, markersKind } from "./line-markers.ts";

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

const CASES = [
  {
    kind: bindKind(foldingKind),
    property: FOLDING_PROPERTY,
    feature: "foldingFeature",
    point: "com.intellij.lang.foldingBuilder",
    element: `<lang.foldingBuilder language="" implementationClass="${FOLDING_BUILDER_CLASS}"/>`
  },
  {
    kind: bindKind(markersKind),
    property: MARKERS_PROPERTY,
    feature: "markersFeature",
    point: "com.intellij.codeInsight.lineMarkerProvider",
    element: `<codeInsight.lineMarkerProvider language="" implementationClass="${LINE_MARKER_PROVIDER_CLASS}"/>`
  },
  {
    kind: bindKind(bannerKind),
    property: BANNER_PROPERTY,
    feature: "bannerFeature",
    point: "com.intellij.editorNotificationProvider",
    element: `<editorNotificationProvider implementation="${BANNER_PROVIDER_CLASS}"/>`
  }
] as const;

function plan(kind: EntrypointKind) {
  return kind.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name: "notes",
        file: `/app/entrypoints/notes.${kind.kind}.ts`
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({
      [kind.kind]: {
        filePatterns: ["*.md"],
        run: () => []
      }
    })
  });
}

for (const { kind, property, feature, element, point } of CASES) {
  test(`a ${kind.kind} provider registers the host's class, its files and its feature`, async () => {
    assert.ok(kind.pattern.test(`todo-lines.${kind.kind}`));
    const planned = await plan(kind);
    assert.deepEqual(planned.pluginXml.extensions, [element]);
    assert.deepEqual(JSON.parse(planned.hostProperties[property] ?? ""), [
      {
        provider: "notes",
        filePatterns: ["*.md"]
      }
    ]);
    assert.match(planned.entryModule.features?.join() ?? "", new RegExp(`^${feature}[(]`, "u"));
    assert.equal(planned.entryModule.isProvidedByDevelopment, true);
    assert.deepEqual(kind.contribute([]).pluginXml.extensions, []);
  });

  test(`dev registers and disposes the ${kind.kind} extension itself, so adding or removing it applies live`, () => {
    const described: ExtensionPoint = {
      name: point,
      area: "application",
      isDynamic: true,
      declaringPlugin: "com.intellij",
      kind: "interface",
      attributes: [],
      apiStatus: [],
      uses: 0
    };
    const { pluginXml, contributions } = splitForDevelopment({
      pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
    ${element}
  </extensions>
</idea-plugin>`,
      facts: {
        pointOf: () => described,
        topicOf: () => undefined
      }
    });
    assert.deepEqual(
      contributions.map(({ isStatic }) => isStatic),
      [false]
    );
    assert.doesNotMatch(pluginXml, /implementation/u);
  });
}
