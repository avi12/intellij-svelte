import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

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
}

const table: Table = JSON.parse(readFileSync(TABLE, "utf8"));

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
  timeline: /timeline-trigger|animation-range/u,
  animation: /^(?:animation|transition)(?:-|$)/u,
  line: /(?:border|outline|rule)/u,
  size: /(?:^|-)(?:width|height|size|columns?)(?:$|-)/u,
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
