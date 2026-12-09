import assert from "node:assert/strict";
import { test } from "node:test";

import * as compiler from "svelte/compiler";

import { moduleSource } from "#src/dev/native/compiler/module-source.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";

import { projectTemplateKind } from "./project-template.ts";
import { isTemplateModule, templateSchema } from "./template.ts";

function planned({ name, title = name }: { name: string; title?: string }) {
  return {
    name,
    moduleTypeId: `com.example.${name}`,
    file: `/p/${name}.projecttemplate.svelte`,
    title,
    description: undefined,
    icon: undefined,
    iconFile: undefined
  };
}

test("a template's class and extension depend on its name only, so adding or removing one leaves the others", () => {
  const both = projectTemplateKind.hostFiles([planned({ name: "app" }), planned({ name: "my-lib" })]);
  const one = projectTemplateKind.hostFiles([
    planned({
      name: "my-lib",
      title: "Renamed"
    })
  ]);
  const file = "src/main/kotlin/com.avi12.intellijsvelte.templates.generated".replaceAll(".", "/");
  const path = `${file}/ProjectTemplate_my_lib.kt`;
  assert.deepEqual(one[path], both[path]);
  assert.equal(Object.keys(one).length, 1);
  // The generator of small IDEs, and the module type whose builder IntelliJ IDEA's wizard lists
  const registered = projectTemplateKind.pluginXml([planned({ name: "my-lib" })]).extensions.join("\n");
  assert.match(registered, /<directoryProjectGenerator /u);
  assert.match(registered, /<moduleType id="com\.example\.my-lib" /u);
});

test("an edited title changes only the property the host reads again", () => {
  const properties = projectTemplateKind.hostProperties([
    planned({
      name: "app",
      title: "New title"
    })
  ]);
  assert.match(properties["projectTemplates"] ?? "", /New title/u);
});

test("a template needs values and generate", () => {
  assert.equal(templateSchema.safeParse({ title: "x" }).success, false);
});

test("a template path stays inside its folder", () => {
  for (const path of ["/etc/x", "..\\x", "a/../../x", "C:/x"]) {
    assert.equal(templatePathSchema.safeParse(path).success, false, path);
  }

  assert.ok(templatePathSchema.safeParse("src/..hidden/index.ts").success);
});

test("an edited template runs the plugin again instead of swapping its component alone", () => {
  assert.ok(isTemplateModule("C:/app/entrypoints/store.filetemplate.svelte"));
  assert.ok(isTemplateModule("C:/app/entrypoints/app.projecttemplate/index.svelte"));
  assert.equal(isTemplateModule("C:/app/entrypoints/app.toolwindow.svelte"), false);

  function compiled(file: string) {
    return moduleSource({
      id: `${process.cwd().replaceAll("\\", "/")}/${file}`,
      source: "<script module>export const fileTemplate = {};</script><p>a</p>",
      root: process.cwd(),
      compiler
    });
  }

  assert.doesNotMatch(compiled("a.filetemplate.svelte"), /import\.meta\.hot\.accept/u);
  assert.match(compiled("a.toolwindow.svelte"), /import\.meta\.hot\.accept/u);
});
