import assert from "node:assert/strict";
import { test } from "node:test";

import { templatePathSchema } from "#src/protocol/areas/project/templates.js";

import { projectTemplateKind } from "./project-template.ts";
import { templateSchema } from "./template.ts";

function planned({ name, title = name }: { name: string; title?: string }) {
  return {
    name,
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
  assert.equal(projectTemplateKind.pluginXml([planned({ name: "my-lib" })]).extensions.length, 1);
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
