import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { SymbolKind } from "./locate.ts";
import { defineSymbolDocs } from "./symbol-docs.ts";
import { isNativelyDocumented, isTagNativelyDocumented } from "./web-types.ts";

const project = mkdtempSync(path.join(tmpdir(), "native-attributes-"));
const library = path.join(project, "node_modules", "lib");
mkdirSync(library, { recursive: true });
writeFileSync(
  path.join(project, "package.json"),
  JSON.stringify({
    dependencies: {
      lib: "1.0.0"
    }
  })
);
writeFileSync(
  path.join(library, "package.json"),
  JSON.stringify({
    name: "lib",
    "web-types": "./web-types.json"
  })
);
writeFileSync(
  path.join(library, "web-types.json"),
  JSON.stringify({
    framework: "svelte",
    contributions: {
      html: {
        elements: [
          {
            name: "Base",
            attributes: [
              {
                name: "appearance",
                description: "How it looks."
              },
              { name: "bare" }
            ]
          },
          {
            name: "Button",
            extends: "/html/elements/Base",
            attributes: []
          },
          {
            name: "Panel",
            description: "Lays out its children.",
            attributes: []
          }
        ]
      }
    }
  })
);
const file = path.join(project, "src", "Page.svelte");
const TEXT = '<Button appearance="accent" tone="loud" bare="x" />\n';
const ATTRIBUTE_URL = "https://example.test/attribute";
const VALUE_URL = "https://example.test/value";

const docs = defineSymbolDocs({
  resolvers: [
    ({ kind, name }) =>
      kind === SymbolKind.MARKUP_TAG
        ? {
            kind,
            name,
            description: `The ${name} tag.`
          }
        : undefined,
    ({ kind, name, parent }) =>
      kind === SymbolKind.MARKUP_ATTRIBUTE
        ? {
            kind,
            name,
            ...(parent === undefined ? {} : { parent }),
            title: `${name} attribute page`,
            description: `The ${name} prop.`,
            url: ATTRIBUTE_URL,
            values: [
              {
                name: "accent",
                description: "The accent fill.",
                url: VALUE_URL
              },
              {
                name: "loud",
                description: "Loud."
              }
            ]
          }
        : undefined
  ]
});

function hoverAt(needle: string) {
  return docs.hover({
    text: TEXT,
    path: file,
    offset: TEXT.indexOf(needle) + 1
  });
}

test("web-types of a dependency document an attribute of an element or of one it extends, with a description", () => {
  assert.equal(
    isNativelyDocumented({
      file,
      tag: "Button",
      attribute: "appearance"
    }),
    true
  );
  assert.equal(
    isNativelyDocumented({
      file,
      tag: "Button",
      attribute: "tone"
    }),
    false
  );
  assert.equal(
    isNativelyDocumented({
      file,
      tag: "Button",
      attribute: "bare"
    }),
    false
  );
  assert.equal(
    isNativelyDocumented({
      file: "Page.svelte",
      tag: "Button",
      attribute: "appearance"
    }),
    false
  );
});

test("an attribute name the web-types document shows no framework page", () => {
  assert.equal(hoverAt("appearance"), null);
});

test("a value of that attribute shows its own page, without a second page of the attribute", () => {
  const html = hoverAt("accent")?.html ?? "";
  assert.match(html, /The accent fill\./u);
  assert.match(html, new RegExp(VALUE_URL, "u"));
  assert.doesNotMatch(html, /attribute page|<hr>/u);
});

test("an attribute the web-types do not document keeps the framework page, and its values close with it", () => {
  assert.match(hoverAt("tone")?.html ?? "", /tone attribute page/u);
  const value = hoverAt("loud")?.html ?? "";
  assert.match(value, /Loud\..*<hr>.*tone attribute page/su);
  assert.equal(value.split(ATTRIBUTE_URL).length - 1, 1);
});

// A tag the web-types document is answered by the IDE alone, so the popup of one place is one page, not a pager of two
function tagHover({ tag }: { tag: string }) {
  const text = `<${tag} />
`;
  return docs.hover({
    text,
    path: file,
    offset: 2
  });
}

test("a tag the web-types document shows no framework page, one the web-types lack keeps it", () => {
  assert.equal(
    isTagNativelyDocumented({
      file,
      tag: "Panel"
    }),
    true
  );
  assert.equal(
    isTagNativelyDocumented({
      file,
      tag: "Button"
    }),
    false
  );
  assert.equal(tagHover({ tag: "Panel" }), null);
  assert.match(tagHover({ tag: "Button" })?.html ?? "", /The Button tag\./u);
});
