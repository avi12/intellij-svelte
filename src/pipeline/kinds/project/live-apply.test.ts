import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { splitForDevelopment } from "#src/toolchain/descriptor/descriptor.js";

import { BUILD_SYSTEM_PROPERTY, buildSystemKind } from "./build-system.ts";
import { buildToolKind } from "./build-tool.ts";
import { checkinKind } from "./checkin.ts";
import { fileTemplateKind } from "./file-template.ts";
import { COLUMN_PROPERTY, logColumnKind } from "./log-column.ts";
import { projectTemplateKind } from "./project-template.ts";
import { VCS_PROPERTY, vcsKind } from "./vcs.ts";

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
  moduleTypeId: "p.one",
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
    checkinKind.pluginXml([
      {
        ...entry,
        hasCommitMessage: true
      }
    ]),
    buildToolKind.pluginXml([entry])
  ];
  for (const descriptor of descriptors) {
    const added = split(descriptor);
    assert.ok(added.contributions.length > 0);
    assert.equal(
      added.contributions.some(contribution => contribution.isStatic),
      false
    );
    assert.doesNotMatch(added.pluginXml, /HostCheckin|ProjectTemplate_|moduleType|BuildTool|p\.new\.one/u);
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
                file: "/app/entrypoints/ticket.vcs-log-column.ts"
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
                file: "/app/entrypoints/notes.build-system.ts"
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

test("a version control comes and goes live; its functions change nothing the host holds, its marker only data", async () => {
  const kind = bindKind(vcsKind);
  async function planned(files: Readonly<Record<string, object>>) {
    return kind.plan({
      entrypoints: Object.keys(files).map(name => ({
        kind: kind.kind,
        name,
        file: `/app/entrypoints/${name}.vcs.ts`
      })),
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
      exportsOf: async file => ({
        vcs: files[/(?<name>[\w-]+)\.vcs/u.exec(file)?.groups?.["name"] ?? ""]
      })
    });
  }

  function options(extra: object = {}) {
    return {
      name: "Snapshots",
      rootMarker: ".snapshots",
      changes: () => [],
      contentBefore: () => null,
      commit() {},
      ...extra
    };
  }

  const none = await planned({});
  const added = await planned({ snapshots: options() });
  const recoded = await planned({
    snapshots: options({
      changes: () => [],
      commit() {}
    })
  });
  const withHistory = await planned({ snapshots: options({ history: () => [] }) });
  const remarked = await planned({ snapshots: options({ rootMarker: ".snap" }) });
  const renamed = await planned({ copies: options() });
  assert.equal(split(none.pluginXml).contributions.length, 0);
  const { contributions, pluginXml } = split(added.pluginXml);
  assert.equal(contributions.length, 2);
  assert.ok(contributions.every(contribution => !contribution.isStatic));
  assert.doesNotMatch(pluginXml, /SnapshotsVcs/u);
  assert.deepEqual(recoded, added);
  assert.deepEqual(withHistory.pluginXml, added.pluginXml);
  assert.notEqual(withHistory.hostProperties[VCS_PROPERTY], added.hostProperties[VCS_PROPERTY]);
  assert.notDeepEqual(remarked.pluginXml, added.pluginXml);
  assert.deepEqual(remarked.hostFiles, added.hostFiles);
  assert.notDeepEqual(renamed.pluginXml, added.pluginXml);
  await assert.rejects(
    planned({
      one: options(),
      two: options()
    }),
    /taken by/u
  );
});
