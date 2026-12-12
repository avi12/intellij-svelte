import assert from "node:assert/strict";
import { test } from "node:test";

import { stylesheetModule } from "./module.ts";
import { registerStylesheet, stylesheetSources } from "./registry.ts";
import { withInstancesAsElements, withScopedInstances } from "./scope-markup.ts";

const SCOPE = "svelte-abc";

test("scope: the build adds the class to instances, to a class prop of any shape, and the editor copy uses tags", () => {
  const source = `<Panel class="row"><TextField class={["a", { b: c }]} /><Button /></Panel>\n<style>.row{gap:4px}</style>`;
  const scoped = withScopedInstances({
    source,
    scope: SCOPE
  });
  assert.match(scoped, new RegExp(`<Panel class="row ${SCOPE}">`, "u"));
  assert.match(scoped, new RegExp(`class=\\{\\[\\["a", \\{ b: c \\}\\], "${SCOPE}"\\]\\}`, "u"));
  assert.match(scoped, new RegExp(`<Button class="${SCOPE}" />`, "u"));
  const editor = withInstancesAsElements(source);
  assert.match(editor, /<panel class="row"><text-field class=\{\["a", \{ b: c \}\]\} ?\/><button ?\/><\/panel>/u);
});

test("a declaration that would be dropped fails the build, naming it and the fix", () => {
  const css = ".row { visibility: hidden; gap: wide }";
  assert.throws(
    () =>
      stylesheetModule({
        file: "/p/a.css",
        css
      }),
    /a\.css: \.row \{ visibility: hidden \}.*\n.*\.row \{ gap: wide \}/u
  );
  // A development run applies the rest and reports it, so one declaration does not hold back an update
  const development = stylesheetModule({
    file: "/p/a.css",
    css,
    isDevelopment: true
  });
  assert.match(development.warnings.join(" "), /visibility.*would do nothing/u);
  // A dependency's file is not the author's to fix, and a vendor's property is a fallback
  const dependency = stylesheetModule({
    file: "/p/node_modules/lib/a.css",
    css
  });
  assert.equal(dependency.warnings.length, 2);
  const vendor = stylesheetModule({
    file: "/p/a.css",
    css: ".row { -webkit-user-select: none }"
  });
  assert.equal(vendor.warnings.length, 1);
  // A theme's properties are the IDE's
  const theme = stylesheetModule({
    file: "/p/dusk.theme.svelte",
    css: "Button { arc: 6 }",
    isScoped: true
  });
  assert.equal(theme.warnings.length, 1);
});

test("@import and plain css: the module imports what @import names and registers once by file", () => {
  const shared = stylesheetModule({
    file: "/p/shared.css",
    css: ".a { gap: 2px }"
  });
  assert.equal(shared.scope, undefined);
  const component = stylesheetModule({
    file: "/p/C.svelte",
    css: `@import "./shared.css"; @import url("./more.css"); .b { gap: 1px }`,
    isScoped: true
  });
  assert.match(component.code, /^import "\.\/shared\.css";\nimport "\.\/more\.css";\n/u);
  assert.match(component.scope ?? "", /^svelte-/u);
  assert.deepEqual(component.warnings, []);
});

test("registry: a file registers once and a hot update replaces its sheet, shared css included", () => {
  registerStylesheet({
    file: "shared.css",
    css: ".a { gap: 1px }"
  });
  registerStylesheet({
    file: "shared.css",
    css: ".a { gap: 2px }"
  });
  assert.equal([...stylesheetSources().keys()].filter(file => file === "shared.css").length, 1);
  assert.equal(stylesheetSources().get("shared.css")?.css, ".a { gap: 2px }");
});
