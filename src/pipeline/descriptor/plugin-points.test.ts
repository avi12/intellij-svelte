import assert from "node:assert/strict";
import { test } from "node:test";

import { withOptionalDependencies } from "./dev/dev-descriptor.ts";
import { planPointDescriptors, splitPointDescriptors, withPointDependencies } from "./plugin-points.ts";

const EXTENSIONS = [
  {
    plugin: "JavaScript",
    namespace: "JavaScript",
    xml: ['<predefinedLibraryProvider implementation="a.B"/>']
  },
  {
    plugin: "org.intellij.plugins.markdown",
    namespace: "org.intellij.markdown",
    xml: ['<fenceLanguageProvider implementation="a.C"/>']
  }
];
const FACTS = {
  pointOf: () => ({
    name: "JavaScript.predefinedLibraryProvider",
    area: "application" as const,
    isDynamic: true,
    declaringPlugin: "JavaScript",
    kind: "interface" as const,
    attributes: [],
    apiStatus: [],
    uses: 1
  }),
  topicOf: () => undefined
};
const EMPTY = "<idea-plugin>\n  <id>a</id>\n</idea-plugin>\n";

test("each other plugin's extensions go in a descriptor behind an optional dependency of its own", () => {
  const { lines, descriptors } = planPointDescriptors({
    extensions: EXTENSIONS,
    required: []
  });
  assert.deepEqual(lines, []);
  assert.equal(
    descriptors[0]?.text,
    `<idea-plugin>
  <extensions defaultExtensionNs="JavaScript">
    <predefinedLibraryProvider implementation="a.B"/>
  </extensions>
</idea-plugin>
`
  );
  assert.match(
    withPointDependencies({
      pluginXml: EMPTY,
      descriptors
    }),
    /<depends optional="true" config-file="intellij-svelte-points-JavaScript\.xml">JavaScript<\/depends>/u
  );
});

test("a plugin the descriptor requires already, and a point of the platform's, stay in plugin.xml", () => {
  const { lines, descriptors } = planPointDescriptors({
    extensions: [
      ...EXTENSIONS.slice(0, 1),
      {
        namespace: "org.other",
        xml: ["<thing/>"]
      }
    ],
    required: ["JavaScript"]
  });
  assert.deepEqual(descriptors, []);
  assert.equal(lines.filter(line => line.startsWith("<extensions")).length, 2);
});

test("in development the host registers them, so the jar's descriptor is the same with and without them", () => {
  const { descriptors } = planPointDescriptors({
    extensions: EXTENSIONS.slice(0, 1),
    required: []
  });
  const { kept, contributions } = splitPointDescriptors({
    descriptors,
    facts: FACTS
  });
  assert.deepEqual(kept, []);
  assert.deepEqual(
    contributions.map(({ point, isOptional }) => [point, isOptional]),
    [["JavaScript.predefinedLibraryProvider", true]]
  );
  function jar(listed: typeof kept) {
    return withOptionalDependencies({
      pluginXml: withPointDependencies({
        pluginXml: EMPTY,
        descriptors: listed
      }),
      plugins: ["JavaScript"]
    });
  }

  assert.equal(jar(kept), jar([]));
  assert.match(jar(kept), />JavaScript<\/depends>/u);
});
