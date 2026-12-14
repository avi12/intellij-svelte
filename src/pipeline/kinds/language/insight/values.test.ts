import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { defineValuePictures } from "#src/language/value-pictures/value-pictures.js";
import { renderProvidersModule } from "#src/pipeline/bundle/entry-module.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { markersKind } from "#src/pipeline/kinds/editor/line-markers.js";
import { completionKind } from "#src/pipeline/kinds/language/completion/completion.js";
import { hoverKind } from "#src/pipeline/kinds/language/insight/hover.js";
import { VALUES_FEEDS, valuesKind } from "#src/pipeline/kinds/language/insight/values.js";
import { fedEntrypoints } from "#src/pipeline/plan.js";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.values",
    name: "Values",
    vendor: {
      name: "Example"
    },
    description: "Pictures of values."
  }
});

const FILE = "C:/p/entrypoints/stretch.values.ts";
const SOURCE = {
  kind: valuesKind.kind,
  name: "stretch",
  file: FILE
};
const values = defineValuePictures({
  filePatterns: ["*.svelte"],
  picture: () => undefined
});

test("a values file is planned as a hover, a completion and a markers provider of its own name", () => {
  const fed = fedEntrypoints([SOURCE]);
  assert.deepEqual(fed.map(({ kind }) => kind).toSorted(), Object.keys(VALUES_FEEDS).toSorted());
  for (const entrypoint of fed) {
    assert.equal(entrypoint.name, "stretch-values");
    assert.deepEqual(entrypoint.via, {
      exportName: "values",
      member: entrypoint.kind
    });
  }
});

test("each fed kind reads its member of the one export and imports it in the entry", async () => {
  const fed = fedEntrypoints([SOURCE]);
  for (const kind of [bindKind(hoverKind), bindKind(completionKind), bindKind(markersKind)]) {
    const plan = await kind.plan({
      entrypoints: fed.filter(entrypoint => entrypoint.kind === kind.kind),
      config: CONFIG,
      exportsOf: () => Promise.resolve({ default: values })
    });
    const imports = plan.entryModule.imports?.join("\n") ?? "";
    assert.ok(imports.includes(`import { default as ${kind.exportName}0 } from "${FILE}";`), imports);
    assert.ok(plan.entryModule.features?.[0]?.includes(`"stretch-values": ${kind.exportName}0.${kind.exportName}`));
    assert.ok(Object.values(plan.hostProperties).some(value => value.includes('"provider":"stretch-values"')));
  }
});

test("the values kind itself registers nothing, and dev imports its files", async () => {
  const plan = await bindKind(valuesKind).plan({
    entrypoints: [SOURCE],
    config: CONFIG,
    exportsOf: () => Promise.resolve({ default: values })
  });
  assert.deepEqual(plan.entryModule, {});
  assert.deepEqual(plan.hostProperties, {});
  assert.ok(
    renderProvidersModule({
      kinds: ["hover", "values"],
      entrypoints: "../entrypoints"
    }).includes("values")
  );
});
