import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { renderEntryModule } from "#src/pipeline/bundle/entry-module.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { settingsKind, settingsPageClass, SettingsParent } from "./settings.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.todo",
    name: "Todo",
    vendor: {
      name: "Example"
    },
    description: "Keeps a list."
  }
});

function fileOf(name: string) {
  return `/app/entrypoints/${name}.settings.svelte`;
}

function planPages(pages: Readonly<Record<string, unknown>>) {
  return bindKind(settingsKind).plan({
    entrypoints: Object.keys(pages).map(name => ({
      kind: settingsKind.kind,
      name,
      file: fileOf(name)
    })),
    config: CONFIG,
    async exportsOf(file) {
      const name = Object.keys(pages).find(candidate => fileOf(candidate) === file) ?? "";
      return { settingsPage: pages[name] };
    }
  });
}

test("a page with no options is an IDE-level page under Tools, named after its file", async () => {
  const plan = await planPages({ general: undefined });
  assert.deepEqual(plan.pluginXml.extensions, [
    `<applicationConfigurable id="com.example.todo.settings.general" parentId="tools" displayName="general" instance="${settingsPageClass(0)}"/>`
  ]);
  assert.equal(plan.devOpenHint, undefined);
});

test("title, parent and the project level are declared, each page against its own class", async () => {
  const plan = await planPages({
    general: {
      title: "Todo"
    },
    project: {
      title: 'Todo "here"',
      parent: SettingsParent.EDITOR,
      isProjectLevel: true
    }
  });
  assert.deepEqual(plan.pluginXml.extensions, [
    `<applicationConfigurable id="com.example.todo.settings.general" parentId="tools" displayName="Todo" instance="${settingsPageClass(0)}"/>`,
    `<projectConfigurable id="com.example.todo.settings.project" parentId="editor" displayName="Todo &quot;here&quot;" instance="${settingsPageClass(1)}" nonDefaultProject="true"/>`
  ]);
});

test("a parent that is no section of the Settings dialog fails the plan, naming the file", async () => {
  await assert.rejects(
    planPages({
      general: {
        parent: "toolz"
      }
    }),
    (error: Error) => error.message.startsWith(`${fileOf("general")}: `)
  );
});

test("the host gets one class per page that names its surface and whether it takes the project, not its title", async () => {
  const { hostFiles } = await planPages({
    general: {
      title: "Todo"
    },
    project: {
      isProjectLevel: true
    }
  });
  const folder = "src/main/kotlin/com/avi12/intellijsvelte/settings/pages";
  assert.deepEqual(Object.keys(hostFiles), [`${folder}/SettingsPage0.kt`, `${folder}/SettingsPage1.kt`]);
  const [general = "", project = ""] = Object.values(hostFiles).map(file => ("content" in file ? file.content : ""));
  assert.ok(general.startsWith("package com.avi12.intellijsvelte.settings.pages\n"));
  assert.ok(general.includes("import com.avi12.intellijsvelte.settings.HostConfigurable\n"));
  assert.ok(general.includes('class SettingsPage0 : HostConfigurable("settings:general", null, false)'));
  assert.ok(!general.includes("Todo"));
  assert.ok(!general.includes("openapi.project.Project"));
  assert.ok(project.includes("import com.intellij.openapi.project.Project\n"));
  assert.ok(
    project.includes('class SettingsPage1(project: Project) : HostConfigurable("settings:project", project, false)')
  );
});

test("the entry registers every page as a surface through one feature", async () => {
  const source = renderEntryModule([
    await planPages({
      general: undefined,
      project: undefined
    })
  ]);
  const lines = source.split("\n");
  assert.equal(lines.filter(line => line === 'import { settingsPagesFeature } from "intellij-svelte";').length, 1);
  assert.ok(lines.includes(`import SettingsPage1 from "${fileOf("project")}";`));
  assert.ok(
    source.includes(
      'features: [settingsPagesFeature({ "settings:general": SettingsPage0, "settings:project": SettingsPage1 })]'
    )
  );
});

test("searchableKeywords make one search contributor for the plugin, and hasApplyButton reaches the page's class", async () => {
  const plan = await planPages({
    general: {
      title: "Todo",
      searchableKeywords: ["tasks", "reminder"],
      hasApplyButton: true
    },
    plain: {}
  });
  assert.ok(
    plan.pluginXml.extensions?.includes(
      '<search.optionContributor implementation="com.avi12.intellijsvelte.settings.pages.SettingsSearchOptions"/>'
    )
  );
  const files = plan.hostFiles;
  const search = files["src/main/kotlin/com/avi12/intellijsvelte/settings/pages/SettingsSearchOptions.kt"];
  const source = search !== undefined && "content" in search ? search.content : "";
  assert.ok(source.includes('SearchedPage("com.example.todo.settings.general", "Todo", listOf("tasks", "reminder"))'));
  assert.ok(!source.includes("settings.plain"));
  const page = files["src/main/kotlin/com/avi12/intellijsvelte/settings/pages/SettingsPage0.kt"];
  assert.ok(
    page !== undefined && "content" in page && page.content.includes('HostConfigurable("settings:general", null, true)')
  );
});

test("a plugin whose pages name no keywords registers no search contributor", async () => {
  const plan = await planPages({
    general: {}
  });
  assert.ok(!plan.pluginXml.extensions?.some(entry => entry.includes("search.optionContributor")));
});

test("an empty searchable keyword fails the plan", async () => {
  await assert.rejects(
    planPages({
      general: {
        searchableKeywords: [""]
      }
    })
  );
});
