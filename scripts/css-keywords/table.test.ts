import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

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
