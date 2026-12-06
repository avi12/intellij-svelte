import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev-descriptor.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { BUILD_SYSTEM_PROPERTY, buildSystemKind } from "./build-system.ts";
import { buildToolKind } from "./build-tool.ts";
import { checkinKind } from "./checkin.ts";
import { fileTemplateKind } from "./file-template.ts";
import { COLUMN_PROPERTY, logColumnKind } from "./log-column.ts";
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

test("a log column's class and registration come and go live, and an edit of its title changes the property", async () => {
  const kind = bindKind(logColumnKind);
  async function planned(title?: string) {
    return kind.plan({
      entrypoints:
        title === undefined
          ? []
          : [
              {
                kind: kind.kind,
                name: "ticket",
                file: "/app/entrypoints/ticket.column.ts"
              }
            ],
      config: configSchema.parse({
        manifest: {
          id: "com.example.p",
          name: "P",
          vendor: {
            name: "Example"
          },
          description: "Helps."
        }
      }),
      exportsOf: async () => ({
        column: {
          title,
          values: () => []
        }
      })
    });
  }

  const none = await planned();
  const added = await planned("Ticket");
  const edited = await planned("Issue");
  assert.equal(split(none.pluginXml).contributions.length, 0);
  const { contributions } = split(added.pluginXml);
  assert.equal(contributions.length, 1);
  assert.equal(contributions[0]?.isStatic, false);
  assert.deepEqual(edited.pluginXml, added.pluginXml);
  assert.deepEqual(edited.hostFiles, added.hostFiles);
  assert.notEqual(edited.hostProperties?.[COLUMN_PROPERTY], added.hostProperties?.[COLUMN_PROPERTY]);
});

test("a build system's classes and registrations come and go live, and an edit changes only the properties", async () => {
  const kind = bindKind(buildSystemKind);
  async function planned(projectFile?: string) {
    return kind.plan({
      entrypoints:
        projectFile === undefined
          ? []
          : [
              {
                kind: kind.kind,
                name: "notes",
                file: "/app/entrypoints/notes.buildsystem.ts"
              }
            ],
      config: configSchema.parse({
        manifest: {
          id: "com.example.p",
          name: "P",
          vendor: {
            name: "Example"
          },
          description: "Helps."
        }
      }),
      exportsOf: async () => ({
        buildSystem: {
          name: "Notes",
          projectFile,
          resolve: () => ({})
        }
      })
    });
  }

  const none = await planned();
  const added = await planned("notes.json");
  const edited = await planned("notes.toml");
  assert.equal(split(none.pluginXml).contributions.length, 0);
  const { contributions } = split(added.pluginXml);
  assert.equal(contributions.length, 6);
  assert.ok(contributions.every(contribution => !contribution.isStatic));
  const extensions = added.pluginXml.extensions?.join("") ?? "";
  assert.match(extensions, /com\.example\.p\.notes\.system\.in\.process/u);
  assert.match(extensions, /<configurationType implementation="[\w.]+\.NotesBuildSystemConfigurations"/u);
  assert.match(extensions, /<projectTaskRunner implementation="[\w.]+\.NotesBuildSystemProjectTasks"/u);
  assert.match(extensions, /<toolWindow id="Notes"[^>]* factoryClass="[\w.]+\.NotesBuildSystemToolWindow"/u);
  assert.deepEqual(edited.pluginXml, added.pluginXml);
  assert.deepEqual(edited.hostFiles, added.hostFiles);
  assert.notEqual(edited.hostProperties?.[BUILD_SYSTEM_PROPERTY], added.hostProperties?.[BUILD_SYSTEM_PROPERTY]);
});
