import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as compiler from "svelte/compiler";

import { moduleSource } from "./module-source.ts";

const ROOT = "C:/plugin";

function sourceOf({ file, source = "" }: { file: string; source?: string }) {
  return moduleSource({
    id: `${ROOT}/${file}`,
    source,
    root: ROOT,
    compiler
  });
}

describe("what the compiler answers", () => {
  it("registers a stylesheet", () => {
    assert.match(
      sourceOf({
        file: "shared.css",
        source: ".a { padding: 1px; }"
      }),
      /registerStylesheet/u
    );
  });

  it("lets a stylesheet take its own update, so what imports it keeps its state", () => {
    assert.match(
      sourceOf({
        file: "shared.css",
        source: ".a { padding: 1px; }"
      }),
      /^import\.meta\.hot\?\.accept\(\);$/mu
    );
  });

  it("hands every version of a component to the first wrapper, so a child redraws after its parent has", () => {
    const code = sourceOf({
      file: "Row.svelte",
      source: "<script>let a = 1;</script><p>{a}</p>"
    });
    assert.match(code, /Row = \$\$data\.component \?\?= \$\$made;/u);
    // Drawn again only when the code or an import changed, so an edit of the style keeps the state
    assert.match(code, /Row !== \$\$made && \(!\$\$isSame/u);
    assert.doesNotMatch(code, /update\(module\.default\)/u);
  });

  it("takes a component whose styles hold a block in a custom property", () => {
    const css = ".a { --x: { a: b } }";
    const code = sourceOf({
      file: "Row.svelte",
      source: `<p class="a">a</p><style>${css}</style>`
    });
    assert.ok(code.includes(JSON.stringify(css)));
  });

  it("exports an asset's path", () => {
    assert.equal(sourceOf({ file: "assets/run.svg" }), `export default "${ROOT}/assets/run.svg";`);
  });

  it("exports a JSON value and the keys a name can spell", () => {
    const code = sourceOf({
      file: "data.json",
      source: '{ "title": "a", "no-name": 1 }'
    });
    assert.match(code, /export default data;/u);
    assert.match(code, /export \{ named0 as title \};/u);
    assert.doesNotMatch(code, /as no-name/u);
  });

  it("says how to import a file it cannot", () => {
    assert.throws(() => sourceOf({ file: "picture.png" }), /assets\//u);
  });

  it("ends a component with its source map", () => {
    const code = sourceOf({
      file: "Panel.svelte",
      source: "<label>a</label><style>label { color: red; }</style>"
    });
    assert.match(code, /\n\/\/# sourceMappingURL=data:[^\n]+$/u);
  });
});
