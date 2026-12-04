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

test("@import and plain css: the module imports what @import names, registers once by file, and warns by selector", () => {
  const shared = stylesheetModule({
    file: "/p/shared.css",
    css: ".a { gap: 2px; opacity: 1 }"
  });
  assert.equal(shared.scope, undefined);
  assert.match(shared.warnings.join("\n"), /shared\.css: \.a \{ opacity: 1 \}/u);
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
