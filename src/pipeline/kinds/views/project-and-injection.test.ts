import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { provideInDevelopment, providersInDevelopment } from "#src/dev/server/providers.js";
import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { injectionKind, INJECTIONS_PROPERTY } from "#src/pipeline/kinds/language/injection.js";
import { PROVIDER_KINDS } from "#src/pipeline/kinds/provider-kinds.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { treeDecorationSchema, treeItemSchema } from "#src/protocol/areas/navigation/tree-decorations.js";
import { TreeDecorationsMessageType } from "#src/protocol/areas/navigation/tree-decorations.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { splitForDevelopment } from "#src/toolchain/descriptor/descriptor.js";

import { TREE_PROPERTY, treeKind } from "./tree.ts";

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

function planned<Planned>({ kind, options }: { kind: EntrypointKind<Planned>; options: unknown }) {
  return kind.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name: "notes",
        file: `/app/entrypoints/notes.${kind.kind}.ts`
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ [kind.exportName]: options })
  });
}

function injected(pattern: RegExp) {
  return planned({
    kind: bindKind(injectionKind),
    options: {
      into: {
        filePatterns: ["*.ts"],
        pattern
      },
      language: "SQL",
      prefix: "SELECT "
    }
  });
}

test("an injection is the host's injector and a rule it reads, with a Java pattern", async () => {
  const plan = await injected(/sql`(?<code>[^`]*)`$/u);
  assert.match(plan.pluginXml.extensions?.[0] ?? "", /<multiHostInjector implementation="[\w.]+HostLanguageInjector"/u);
  const [rule] = JSON.parse(plan.hostProperties[INJECTIONS_PROPERTY] ?? "[]");
  assert.deepEqual(rule, {
    provider: "notes",
    filePatterns: ["*.ts"],
    pattern: "sql`(?<code>[^`]*)`\\z",
    language: "SQL",
    prefix: "SELECT "
  });
  assert.deepEqual(plan.entryModule, {});
});

test("a pattern without a code group, or one Java reads differently, names the file", async () => {
  await assert.rejects(injected(/sql`.*`/u), /notes\.injection\.ts.*\(\?<code>/su);
  await assert.rejects(injected(/(?<code>a)\1/u), /backreference/u);
});

test("a tree decorator registers both providers and answers in Node, where dev swaps it", async () => {
  const plan = await planned({
    kind: bindKind(treeKind),
    options: {
      filePatterns: ["*.md"],
      run: () => null
    }
  });
  const points = plan.pluginXml.extensions?.map(xml => /<(?<point>\w+)/u.exec(xml)?.groups?.["point"]);
  assert.deepEqual(points, ["projectViewNodeDecorator", "treeStructureProvider"]);
  assert.equal(JSON.parse(plan.hostProperties[TREE_PROPERTY] ?? "[]")[0].provider, "notes");
  assert.equal(plan.entryModule.isProvidedByDevelopment, true);
  assert.ok(PROVIDER_KINDS.includes("file-decorations"));
});

test("without entrypoints neither kind adds anything", () => {
  for (const kind of [bindKind(treeKind), bindKind(injectionKind)]) {
    const { pluginXml, hostProperties } = kind.contribute([]);
    assert.deepEqual([pluginXml.extensions, hostProperties], [[], {}]);
  }
});

test("a decoration takes only what the project view can show", () => {
  const shown = treeDecorationSchema.safeParse({
    badge: "draft",
    color: "#112233",
    isHidden: true
  });
  assert.ok(shown.success);
  assert.equal(treeDecorationSchema.safeParse({ color: "red" }).success, false);
  assert.equal(treeDecorationSchema.safeParse({ label: "x" }).success, false);
});

test("an edited pattern changes only settings the host reads again, with the same registration", async () => {
  const before = await injected(/sql`(?<code>[^`]*)`/u);
  const after = await injected(/gql`(?<code>[^`]*)`/u);
  assert.deepEqual(after.pluginXml, before.pluginXml);
  assert.notEqual(after.hostProperties[INJECTIONS_PROPERTY], before.hostProperties[INJECTIONS_PROPERTY]);
});

test("a first or last entrypoint of either kind is a contribution the host applies live", async () => {
  const point: ExtensionPoint = {
    name: "com.intellij.multiHostInjector",
    area: "project",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    kind: "interface",
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  const { pluginXml } = await injected(/(?<code>a)/u);
  const split = splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
${(pluginXml.extensions ?? []).join("\n")}
  </extensions>
</idea-plugin>
`,
    facts: {
      pointOf: () => point,
      topicOf: () => undefined
    }
  });
  assert.doesNotMatch(split.pluginXml, /multiHostInjector/u);
  assert.match(JSON.stringify(split.contributions), /HostLanguageInjector/u);
});

test("a node is a file by its path or a labelled node of its own, nested", () => {
  const group = {
    label: "Tests",
    children: [{ path: "/p/a.test.ts" }]
  };
  assert.ok(treeItemSchema.safeParse(group).success);
  assert.equal(treeItemSchema.safeParse({ badge: "x" }).success, false);
});

test("a tree provider needs run or children", async () => {
  const kind = bindKind(treeKind);
  await assert.rejects(
    planned({
      kind,
      options: {
        filePatterns: ["*"]
      }
    }),
    /run, children or both/u
  );
});

test("an edited children function answers at once under dev", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});

  async function answered(label: string) {
    provideInDevelopment({
      "../entrypoints/notes.file-decorations.ts": {
        tree: {
          children: () => [{ label }]
        }
      }
    });
    await nextTick();
    return ide.host.sendMessage(TreeDecorationsMessageType.TREE_DECORATIONS, {
      provider: "notes",
      nodes: [
        {
          path: "/p",
          name: "p",
          isDirectory: true
        }
      ]
    });
  }

  for (const label of ["Before", "After"]) {
    const [entry] = await answered(label);
    assert.deepEqual(entry?.children, [{ label }]);
  }
});
