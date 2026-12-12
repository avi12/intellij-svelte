import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { SymbolKind } from "./locate.ts";
import { propTypeNames } from "./prop-type.ts";
import { defineSymbolDocs } from "./symbol-docs.ts";

const directory = mkdtempSync(path.join(tmpdir(), "prop-type-"));
writeFileSync(
  path.join(directory, "CardFrame.svelte"),
  '<script lang="ts">\n  interface Props {\n    glyph: GlyphInput;\n    title?: string | undefined;\n    tone: Tone | null;\n  }\n</script>'
);
const PAGE = '<script>import CardFrame from "./CardFrame.svelte";</script>\n<CardFrame glyph={x} />';
const file = path.join(directory, "Page.svelte");

test("the declared type names of a prop come from the imported component's Props", () => {
  assert.deepEqual(
    propTypeNames({
      text: PAGE,
      path: file,
      tag: "CardFrame",
      attribute: "glyph"
    }),
    ["GlyphInput"]
  );
  assert.deepEqual(
    propTypeNames({
      text: PAGE,
      path: file,
      tag: "CardFrame",
      attribute: "tone"
    }),
    ["Tone"]
  );
  assert.deepEqual(
    propTypeNames({
      text: PAGE,
      path: file,
      tag: "CardFrame",
      attribute: "title"
    }),
    []
  );
  assert.deepEqual(
    propTypeNames({
      text: PAGE,
      path: file,
      tag: "Other",
      attribute: "glyph"
    }),
    []
  );
});

test("a hover on an attribute without docs shows the doc of its declared type", () => {
  const docs = defineSymbolDocs({
    types: {
      GlyphInput: {
        kind: SymbolKind.MARKUP_ATTRIBUTE,
        name: "GlyphInput",
        description: "A Fluent glyph."
      }
    }
  });
  const hover = docs.hover({
    text: PAGE,
    path: file,
    offset: PAGE.indexOf("glyph={") + 2
  });
  assert.match(hover?.html ?? "", /A Fluent glyph\./u);
});
