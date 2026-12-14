import assert from "node:assert/strict";
import { test } from "node:test";

import { defineCssProperties } from "#src/css/custom-properties/define.js";
import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";
import { completionKind } from "#src/pipeline/kinds/language/completion/completion.js";
import { CSS_PROPERTIES_FEEDS, cssPropertiesKind } from "#src/pipeline/kinds/language/insight/css-properties.js";
import { diagnosticsKind } from "#src/pipeline/kinds/language/insight/diagnostics.js";
import { hoverKind } from "#src/pipeline/kinds/language/insight/hover.js";
import { inlaysKind } from "#src/pipeline/kinds/language/insight/inlays.js";
import { valuesKind } from "#src/pipeline/kinds/language/insight/values.js";
import { fedEntrypoints } from "#src/pipeline/plan.js";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.tokens",
    name: "Tokens",
    vendor: {
      name: "Example"
    },
    description: "Design tokens."
  }
});

const FILE = "C:/p/entrypoints/tokens.css-properties.ts";
const cssProperties = defineCssProperties({
  properties: [
    {
      name: "--accent",
      syntax: "<color>",
      light: "#005fb8"
    },
    {
      name: "--corner",
      syntax: "<length>",
      light: "4px"
    }
  ]
});

test("a custom properties file is planned as each kind it feeds, under one provider name", () => {
  const fed = fedEntrypoints([
    {
      kind: cssPropertiesKind.kind,
      name: "tokens",
      file: FILE
    }
  ]);
  assert.deepEqual(fed.map(({ kind }) => kind).toSorted(), Object.keys(CSS_PROPERTIES_FEEDS).toSorted());
  assert.ok(fed.every(({ name }) => name === "tokens-css-properties"));
});

test("two kinds feeding one feature both run, through one registration of it", async () => {
  const fed = fedEntrypoints([
    {
      kind: cssPropertiesKind.kind,
      name: "tokens",
      file: FILE
    },
    {
      kind: valuesKind.kind,
      name: "stretch",
      file: "C:/p/entrypoints/stretch.values.ts"
    }
  ]);
  const plan = await bindKind(hoverKind).plan({
    entrypoints: fed.filter(({ kind }) => kind === hoverKind.kind),
    config: CONFIG,
    exportsOf: file =>
      Promise.resolve(
        file === FILE
          ? { cssProperties }
          : {
              values: {
                hover: {
                  filePatterns: ["*.svelte"],
                  run: () => null
                }
              }
            }
      )
  });
  assert.equal(plan.entryModule.features?.length, 1);
  const [feature = ""] = plan.entryModule.features ?? [];
  assert.ok(feature.includes('"tokens-css-properties"') && feature.includes('"stretch-values"'), feature);
});

test("every fed kind reads its options from the one export", async () => {
  const fed = fedEntrypoints([
    {
      kind: cssPropertiesKind.kind,
      name: "tokens",
      file: FILE
    }
  ]);
  for (const kind of [
    bindKind(completionKind),
    bindKind(diagnosticsKind),
    bindKind(markersKind),
    bindKind(hoverKind),
    bindKind(inlaysKind)
  ]) {
    const plan = await kind.plan({
      entrypoints: fed.filter(entrypoint => entrypoint.kind === kind.kind),
      config: CONFIG,
      exportsOf: () => Promise.resolve({ cssProperties })
    });
    assert.ok(
      Object.values(plan.hostProperties).some(value => value.includes("tokens-css-properties")),
      kind.kind
    );
  }
});

test("the features of a custom properties file answer from its properties", () => {
  const text = "a { border-radius: var(--accent); color: var(--accent); }";
  const document = {
    text,
    path: "a.css",
    languageId: "css",
    version: 1
  };
  assert.equal(cssProperties.diagnostics.run(document).length, 1);
  assert.equal(cssProperties.markers.run(document).length, 2);
  const hover = cssProperties.hover.run({
    ...document,
    offset: text.lastIndexOf("--accent") + 1
  });
  assert.match(hover?.html ?? "", /--accent/u);
});
