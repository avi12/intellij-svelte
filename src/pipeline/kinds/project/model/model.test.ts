import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev/dev-descriptor.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { checkFacetSettings, facetKind, FACETS_PROPERTY } from "./facet.ts";
import { sdkKind, SDKS_PROPERTY } from "./sdk.ts";

const config = configSchema.parse({
  manifest: {
    id: "com.example.deno",
    name: "Deno",
    vendor: {
      name: "Me"
    },
    description: "Runs Deno."
  }
});

function plan({ kind, name, options }: { kind: EntrypointKind; name: string; options: object }) {
  return kind.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name,
        file: `/p/${name}.${kind.kind}.ts`
      }
    ],
    config,
    exportsOf: async () => ({ [kind.kind]: options })
  });
}

// As the IDE declares them: all dynamic, so a development run registers and unregisters them itself
function pointOf(name: string) {
  const point: ExtensionPoint = {
    name,
    area: "application",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    kind: "abstractClass",
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  return point;
}

function split(extensions: readonly string[]) {
  return splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
${extensions.join("\n")}
  </extensions>
</idea-plugin>
`,
    facts: {
      pointOf,
      topicOf: () => undefined
    }
  });
}

test("an SDK type is a class that names itself and data the host reads again after an edit", async () => {
  const planned = await plan({
    kind: bindKind(sdkKind),
    name: "deno",
    options: {
      name: "Deno",
      executable: "bin/deno"
    }
  });

  assert.match(planned.pluginXml.extensions?.join("") ?? "", /<sdkType implementation=".*DenoSdkType"/u);
  assert.match(
    Object.values(planned.hostFiles)
      .map(file => ("content" in file ? file.content : ""))
      .join(""),
    /class DenoSdkType : HostSdkType\("com\.example\.deno\.deno", "deno"\)/u
  );
  assert.deepEqual(JSON.parse(planned.hostProperties[SDKS_PROPERTY] ?? ""), [
    {
      provider: "deno",
      title: "Deno",
      executable: "bin/deno",
      homes: [],
      versionArguments: ["--version"]
    }
  ]);
  assert.equal(split(planned.pluginXml.extensions ?? []).contributions.length, 1);
});

test("a facet that detects a file also registers a detector, whose class changes with the file name", async () => {
  async function planned(detect?: string) {
    return plan({
      kind: bindKind(facetKind),
      name: "deno",
      options: {
        name: "Deno",
        detect
      }
    });
  }

  const plain = await planned();
  const detecting = await planned("deno.json");
  const renamed = await planned("deno.jsonc");

  assert.equal(split(plain.pluginXml.extensions ?? []).contributions.length, 1);
  assert.equal(split(detecting.pluginXml.extensions ?? []).contributions.length, 2);
  assert.notDeepEqual(detecting.hostFiles, renamed.hostFiles);
  assert.equal(detecting.hostProperties[FACETS_PROPERTY], renamed.hostProperties[FACETS_PROPERTY]);
});

test("detect is a file name, and a misspelt option is refused", () => {
  const withFolder = facetKind.optionsSchema.safeParse({
    name: "Deno",
    detect: "src/deno.json"
  });

  assert.equal(withFolder.success, false);
  assert.equal(sdkKind.optionsSchema.safeParse({ name: "Deno" }).success, false);
});

test("a facet that names a settings page the plugin lacks fails the build with the file to add", async () => {
  const entrypoint = {
    kind: "facet",
    name: "deno",
    file: "deno.facet.ts"
  };
  async function exportsOf() {
    return {
      facet: {
        name: "Deno",
        settings: "runtime"
      }
    };
  }

  await assert.rejects(
    checkFacetSettings({
      entrypoints: [entrypoint],
      exportsOf
    }),
    /no runtime\.settings\.svelte/u
  );
  await checkFacetSettings({
    entrypoints: [
      entrypoint,
      {
        kind: "settings",
        name: "runtime",
        file: "runtime.settings.svelte"
      }
    ],
    exportsOf
  });
});
