import assert from "node:assert/strict";
import { test } from "node:test";

import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev-descriptor.js";

import { buildToolKind } from "./build-tool.ts";
import { checkinKind } from "./checkin.ts";
import { fileTemplateKind } from "./file-template.ts";
import { projectTemplateKind } from "./project-template.ts";

// As the IDE declares them: each of these points is dynamic, so the host of a development run registers and
// unregisters their extensions itself.
function pointOf(name: string) {
  const point: ExtensionPoint = {
    name,
    area: "application",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    kind: "interface",
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  return point;
}

function split({ extensions = [], actions = [] }: { extensions?: readonly string[]; actions?: readonly string[] }) {
  return splitForDevelopment({
    pluginXml: `<idea-plugin>
  <extensions defaultExtensionNs="com.intellij">
${extensions.join("\n")}
  </extensions>
  <actions>
${actions.join("\n")}
  </actions>
</idea-plugin>
`,
    facts: {
      pointOf,
      topicOf: () => undefined
    }
  });
}

const entry = {
  name: "one",
  file: "/p/one.ts",
  actionId: "p.new.one",
  title: "One",
  description: undefined,
  icon: undefined,
  iconFile: undefined
};

test("adding or removing the first of each kind is a contribution the host applies, never part of the jar", () => {
  const descriptors = [
    projectTemplateKind.pluginXml([entry]),
    fileTemplateKind.pluginXml([entry]),
    checkinKind.pluginXml([entry]),
    buildToolKind.pluginXml([entry])
  ];
  for (const descriptor of descriptors) {
    const added = split(descriptor);
    assert.equal(added.contributions.length, 1);
    assert.equal(added.contributions[0]?.isStatic, false);
    assert.doesNotMatch(added.pluginXml, /HostCheckin|ProjectTemplate_|BuildTool|p\.new\.one/u);
  }

  assert.equal(split({}).contributions.length, 0);
});
