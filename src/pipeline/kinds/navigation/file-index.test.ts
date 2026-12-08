import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev/dev-descriptor.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { INDEXES_PROPERTY, indexKind } from "./file-index.ts";
import { javaPatternOf } from "./index-pattern.ts";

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

async function planned(indexes: Readonly<Record<string, unknown>>) {
  const kind = bindKind(indexKind);
  return kind.plan({
    entrypoints: Object.keys(indexes).map(name => ({
      kind: kind.kind,
      name,
      file: `/app/entrypoints/${name}.index.ts`
    })),
    config: CONFIG,
    exportsOf: async file => ({ index: indexes[/(?<name>[\w-]+)\.index\.ts$/u.exec(file)?.groups?.["name"] ?? ""] })
  });
}

function headings({ pattern, filePatterns = ["*.md"] }: { pattern: RegExp; filePatterns?: readonly string[] }) {
  return {
    headings: {
      filePatterns,
      entries: [{ pattern }]
    }
  };
}

function split(extensions: readonly string[]) {
  const point: ExtensionPoint = {
    name: "com.intellij.fileBasedIndex",
    area: "application",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    kind: "interface",
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  return splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
${extensions.join("\n")}
  </extensions>
</idea-plugin>
`,
    facts: {
      pointOf: () => point,
      topicOf: () => undefined
    }
  });
}

test("each index is a generated class, an extension and a definition the host reads", async () => {
  const plan = await planned(headings({ pattern: /^# (?<key>.+)$/mu }));
  const [extension] = plan.pluginXml.extensions ?? [];
  assert.match(extension ?? "", /<fileBasedIndex implementation="[\w.]+\.generated\.FileIndex_headings" id="/u);
  assert.match(Object.keys(plan.hostFiles)[0] ?? "", /indexes\/generated\/FileIndex_headings\.kt$/u);
  const [definition] = JSON.parse(plan.hostProperties[INDEXES_PROPERTY] ?? "[]");
  assert.equal(definition.id, "com.example.notes.headings");
  assert.deepEqual(plan.entryModule, {});
});

test("adding, editing, renaming and removing an index are contributions the host applies live", async () => {
  async function contributionsOf(indexes: Readonly<Record<string, unknown>>) {
    const plan = await planned(indexes);
    const { contributions, pluginXml } = split(plan.pluginXml.extensions ?? []);
    assert.doesNotMatch(pluginXml, /fileBasedIndex/u);
    assert.ok(contributions.every(({ isStatic }) => !isStatic));
    return contributions.map(({ xml }) => xml);
  }

  const first = await contributionsOf(headings({ pattern: /# (?<key>.+)/u }));
  assert.equal(first.length, 1);
  assert.deepEqual(await contributionsOf(headings({ pattern: /# (?<key>.+)/u })), first);
  assert.notDeepEqual(await contributionsOf(headings({ pattern: /## (?<key>.+)/u })), first);
  assert.notDeepEqual(
    await contributionsOf(
      headings({
        pattern: /# (?<key>.+)/u,
        filePatterns: ["*.txt"]
      })
    ),
    first
  );
  assert.notDeepEqual(await contributionsOf({ titles: headings({ pattern: /# (?<key>.+)/u }).headings }), first);
  assert.deepEqual(await contributionsOf({}), []);
});

test("a pattern Java cannot run names the file and the reason", async () => {
  await assert.rejects(planned(headings({ pattern: /# (.+)/u })), /headings\.index\.ts.*\(\?<key>/su);
  await assert.rejects(planned(headings({ pattern: /(?<key>a)\1/u })), /backreference/u);
});

test("what means the same in Java is kept, and what differs is rewritten", () => {
  assert.equal(javaPatternOf(/(?<key>\d+\w\.\/)/), String.raw`(?<key>\d+\w\.\/)`);
  assert.equal(javaPatternOf(/(?<key>a)$/), String.raw`(?<key>a)\z`);
  assert.equal(javaPatternOf(/(?<key>a{b})/), String.raw`(?<key>a\{b})`);
  assert.equal(javaPatternOf(/(?<key>[[&\b]+)/), String.raw`(?<key>[\[\&\x08]+)`);
  assert.equal(javaPatternOf(/(?<key>[^]\v\0)/), String.raw`(?<key>[\s\S]\x0B\x00)`);
  assert.equal(javaPatternOf(/(?<key>\p{L}\p{Script=Greek})/iu), String.raw`(?iu)(?<key>\p{L}\p{script=Greek})`);
  assert.equal(javaPatternOf(/(?<key>\u{1F600})/u), String.raw`(?<key>\x{1F600})`);
  assert.equal(javaPatternOf(/(?<key>.)/), String.raw`(?<key>[^\n\r\u2028\u2029])`);
  assert.equal(javaPatternOf(/(?<key>.)/s), "(?<key>(?s:.))");
  assert.match(javaPatternOf(/^(?<key>\s)/m), /^\(\?<!\[\^/u);
});

test("what Java reads differently is refused", () => {
  // Written as text: several are what the linter refuses in a literal
  const patterns = [
    ["(?<key>a)", "y"],
    [String.raw`(?<key>\q)`, ""],
    ["(?<key>[])", ""],
    ["(?<=a+)(?<key>b)", ""],
    ["(?<my_name>a)(?<key>b)", ""]
  ] as const;
  for (const [source, flags] of patterns) {
    const pattern = new RegExp(source, flags);
    assert.throws(() => javaPatternOf(pattern), Error, String(pattern));
  }
});
