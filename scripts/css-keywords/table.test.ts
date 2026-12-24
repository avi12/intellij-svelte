import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isReleased, membersOf } from "#scripts/web-data/browser-data.ts";
import { SymbolKind } from "#src/language/documentation/symbol-kind.js";

import { cssKeywordTable, undescribed } from "./gen-css-keywords.ts";
import { browserProperties, CSS_NAME, editorProperties, mdnProperties, standardProperties } from "./grammar/sources.ts";
import { NAMED_COLORS } from "./named-colors.ts";

const TABLE = new URL("../../host/src/main/resources/intellij-svelte/css-keywords.json", import.meta.url);
const GENERIC_DESCRIPTION = /^(?:A keyword value of|$)/u;

interface Page {
  description: string;
  url: string;
}

interface Property {
  url: string;
  values: Record<string, string>;
}

interface Table {
  properties: Record<string, Property>;
  globals: Record<string, Page>;
  colors: {
    url: string;
    names: string[];
    hex: Record<string, string>;
    extras: Record<string, Page>;
  };
  names: Record<string, Record<string, Page>>;
}

const text = readFileSync(TABLE, "utf8");
const table: Table = JSON.parse(text);

test("the data packages have no keyword, function, at-rule, pseudo or unit that nothing describes", () => {
  assert.deepEqual(undescribed(), [], "write a sentence for each in scripts/css-keywords/roles/ or symbols/");
});

test("a property links a page that exists: its own, the one of its present name, or a list it is on", () => {
  const mdn = "https://developer.mozilla.org/docs/Web/CSS/Reference/";
  const pages = {
    display: `${mdn}Properties/display`,
    "-ms-touch-action": `${mdn}Properties/touch-action`,
    "-webkit-animation": `${mdn}Properties/animation`,
    "offset-block-end": `${mdn}Properties/inset-block-end`,
    "font-display": `${mdn}At-rules/@font-face/font-display`,
    "-moz-binding": `${mdn}Mozilla_extensions`,
    "nav-up": "https://drafts.csswg.org/css-ui-4/#propdef-nav-up"
  };
  assert.deepEqual(Object.fromEntries(Object.keys(pages).map(name => [name, table.properties[name]?.url])), pages);
});

test("the committed table is what the data gives", () => {
  assert.ok(text === `${JSON.stringify(cssKeywordTable())}\n`, "run bun run gen:css-keywords");
});

test("every property is one a standard, a browser or MDN has now, or an editor still completes", () => {
  function isKnown(name: string) {
    return (
      standardProperties.has(name) || browserProperties.has(name) || name in mdnProperties || editorProperties.has(name)
    );
  }

  assert.deepEqual(
    Object.keys(table.properties).filter(name => !isKnown(name)),
    []
  );
  assert.deepEqual(
    Object.keys(table.properties).filter(name => /^timeline-trigger-(?:exit-)?range-/u.test(name)),
    []
  );
});

test("a keyword a browser ships is in the table: values of its own, of a shorthand's longhands, and for any property", () => {
  const shipped = {
    "position-area": ["left", "span-all", "self-block-end"],
    "position-try-fallbacks": ["flip-x", "flip-y"],
    width: ["stretch"],
    appearance: ["base-select"],
    "text-wrap": ["balance", "pretty", "nowrap"],
    "white-space": ["preserve", "break-spaces", "collapse"],
    "place-content": ["space-between", "first", "safe"],
    "justify-self": ["anchor-center"],
    "row-rule-style": ["dashed"],
    "list-style-type": ["cjk-decimal", "disclosure-open"]
  };
  const missing = Object.entries(shipped).flatMap(([property, keywords]) =>
    keywords.filter(keyword => table.properties[property]?.values[keyword] === undefined)
  );
  assert.deepEqual(missing, []);
  assert.ok(table.globals["revert-rule"] !== undefined);
});

test("no keyword the browser data has a browser for is left out", () => {
  const colors = new Set(["currentColor", "transparent"]);
  const functions = new Set(Object.keys(table.names[SymbolKind.CSS_FUNCTION] ?? {}));
  const missing = [...browserProperties].flatMap(([property, entry]) =>
    membersOf(entry)
      .filter(([keyword, { __compat: compat }]) => {
        const isKeyword = compat?.description === `<code>${keyword}</code>` && CSS_NAME.test(keyword);
        const isElsewhere = colors.has(keyword) || keyword in table.globals || functions.has(`${keyword}()`);
        const isCurrent = isReleased(compat) && compat?.status?.deprecated !== true;
        return isKeyword && isCurrent && !isElsewhere && table.properties[property]?.values[keyword] === undefined;
      })
      .map(([keyword]) => `${property}: ${keyword}`)
  );
  assert.deepEqual(missing, []);
});

test("every function, at-rule, pseudo and unit has a sentence and a link, under the kind symbolAt gives it", () => {
  const examples = {
    [SymbolKind.CSS_FUNCTION]: ["oklch()", "color-mix()", "if()", "linear()", "minmax()"],
    [SymbolKind.CSS_AT_RULE]: ["@media", "@container", "@starting-style", "@top-left"],
    [SymbolKind.CSS_PSEUDO]: [":hover", ":nth-child()", ":host", ":host()", "::before", "::view-transition-group()"],
    [SymbolKind.CSS_UNIT]: ["px", "cqi", "dvh", "deg", "fr"]
  };
  assert.deepEqual(Object.keys(table.names).toSorted(), Object.keys(examples).toSorted());
  for (const [kind, names] of Object.entries(examples)) {
    assert.deepEqual(
      names.filter(name => table.names[kind]?.[name] === undefined),
      []
    );
  }

  const bare = Object.values(table.names)
    .flatMap(Object.entries)
    .filter(([, page]) => !/^[A-Z:@].{5,}[.!?…]$/su.test(page.description) || !page.url.startsWith("https://"))
    .map(([name]) => name);
  assert.deepEqual(bare, []);
});

test("every keyword value has a real description and a link", () => {
  const bare: string[] = [];
  for (const [property, { url, values }] of Object.entries(table.properties)) {
    assert.match(url, /^https:\/\//u, `${property} has no link`);
    for (const [keyword, description] of Object.entries(values)) {
      if (GENERIC_DESCRIPTION.test(description)) {
        bare.push(`${property}: ${keyword}`);
      }
    }
  }

  assert.deepEqual(bare, []);
});

test("global keywords, extra colours and every named colour have a description, a link and a hex", () => {
  for (const [name, page] of [...Object.entries(table.globals), ...Object.entries(table.colors.extras)]) {
    assert.ok(page.description.length > 0 && page.url.startsWith("https://"), `${name} has no page`);
  }

  assert.ok(table.colors.names.length >= 140);
  for (const name of table.colors.names) {
    assert.match(table.colors.hex[name] ?? "", /^#[0-9a-f]{6}$/u, `${name} has no hex`);
  }
});

// A description is only right for the properties it was written for: it may repeat across properties of one kind
// (the border widths, the alignment words) and never across kinds, which is how "Scales the image as large as it
// can be" ended up on a timeline range. Each kind names why its properties share words.
const KINDS: Record<string, RegExp> = {
  font: /^font-/u,
  wrapping: /^(?:line-break|overflow-wrap|word-wrap|word-break)$/u,
  blend: /blend-mode$/u,
  image: /^(?:background|mask)(?:-|$)/u,
  shadow: /shadow$/u,
  grid: /^grid|-grid-/u,
  breaks: /(?:^|-)(?:break|page-break)(?:$|-)/u,
  filter: /(?:^|-)filter$/u,
  timeline: /timeline|animation-range/u,
  snapping: /scroll-snap|content-zoom-snap/u,
  shape: /^(?:border-shape|clip-path|shape-outside|offset(?:-.+)?)$/u,
  baseline: /^(?:alignment-baseline|baseline-shift|vertical-align)$/u,
  printing: /color-adjust$/u,
  animation: /^(?:animation|transition)(?:-|$)/u,
  line: /(?:border|outline|rule)/u,
  size: /(?:^|-)(?:width|height|size|columns?)(?:$|-)|^flex(?:-basis)?$/u,
  alignment: /(?:^|-)(?:align|justify|place|flex|items|content|self)(?:$|-)/u,
  inset: /^(?:top|right|bottom|left|inset)/u,
  paint: /^(?:fill|stroke)$/u
};
const VENDOR_PREFIX = /^-(?:webkit|moz|ms|o)-/u;
const FILLER = /with no adjustment|^The default .* behaviour|^The browser works out the|^No value: /u;

function kindOf(property: string) {
  const bare = property.replace(VENDOR_PREFIX, "");
  return Object.entries(KINDS).find(([, pattern]) => pattern.test(bare))?.[0] ?? bare.split("-")[0];
}

test("no description is template filler", () => {
  const filler: string[] = [];
  for (const [property, { values }] of Object.entries(table.properties)) {
    for (const [keyword, description] of Object.entries(values)) {
      if (FILLER.test(description)) {
        filler.push(`${property}: ${keyword}`);
      }
    }
  }

  assert.deepEqual(filler, []);
});

test("a description repeats only across properties of one kind", () => {
  const owners = new Map<string, Set<string>>();
  for (const [property, { values }] of Object.entries(table.properties)) {
    for (const description of Object.values(values)) {
      const found = owners.get(description) ?? new Set<string>();
      found.add(property);
      owners.set(description, found);
    }
  }

  const shared = [...owners]
    .filter(([description]) => !Object.values(table.globals).some(page => page.description === description))
    .filter(([, properties]) => new Set([...properties].map(kindOf)).size > 1)
    .map(([description, properties]) => `${description.slice(0, 60)}: ${[...properties].slice(0, 4).join(", ")}`);
  assert.deepEqual(shared, []);
});

test("the committed named colours are exactly mdn-data's named-color keywords", () => {
  const syntaxes: Record<string, { syntax: string }> = JSON.parse(
    readFileSync(new URL("../../node_modules/mdn-data/css/syntaxes.json", import.meta.url), "utf8")
  );
  const keywords = (syntaxes["named-color"]?.syntax ?? "").split("|").map(name => name.trim());
  assert.deepEqual(Object.keys(NAMED_COLORS).toSorted(), keywords.toSorted());
});
