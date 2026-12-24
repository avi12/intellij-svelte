import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { htmlAttributeTable, tableText } from "./gen-html-attributes.ts";

const MDN = "https://developer.mozilla.org/docs/Web/HTML/Reference/";
const TABLE = new URL("../../host/src/main/resources/intellij-svelte/html-attributes.json", import.meta.url);
/** MDN, and the standards and drafts of what it has no page of. */
const DOC_HOSTS = [
  "https://developer.mozilla.org/docs/Web/",
  "https://www.w3.org/TR/wai-aria",
  "https://html.spec.whatwg.org/multipage/",
  "https://w3c.github.io/",
  "https://wicg.github.io/",
  "https://privacycg.github.io/",
  "https://immersive-web.github.io/"
];
// Throws with the name of each attribute that nothing describes, as after a bump of @mdn/browser-compat-data
const table = htmlAttributeTable().attributes;

test("the committed table is what the data gives", () => {
  const isCurrent = readFileSync(TABLE, "utf8") === tableText();
  assert.ok(isCurrent, "run bun run gen:html-attributes");
});

test("an attribute a browser ships and the editor's data does not have is in the table, with its values", () => {
  const newer: Record<string, readonly string[]> = {
    "button:commandfor": [],
    "button:command": ["show-modal", "toggle-popover"],
    "dialog:closedby": ["any", "closerequest", "none"],
    "template:shadowrootmode": ["open", "closed"],
    "iframe:loading": ["lazy", "eager"],
    "link:fetchpriority": ["high", "low", "auto"],
    "video:playsinline": [],
    "*:headingoffset": [],
    "*:writingsuggestions": ["true", "false"]
  };
  const missing = Object.entries(newer).flatMap(([key, values]) =>
    table[key] === undefined ? [key] : values.filter(value => table[key]?.values?.[value] === undefined)
  );
  assert.deepEqual(missing, []);
});

test("an attribute with no page of its own links the one that tells of it", () => {
  const pages = {
    "*:onclick": "https://developer.mozilla.org/docs/Web/API/Element/click_event",
    "*:role": "https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Roles",
    "*:aria-details": "https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-details",
    "*:dropzone": `${MDN}Global_attributes`
  };
  assert.deepEqual(Object.fromEntries(Object.keys(pages).map(key => [key, table[key]?.url])), pages);
});

test("an attribute is described for its element, never by a namesake's text", () => {
  assert.match(table["link:disabled"]?.description ?? "", /stylesheet/u);
  assert.match(table["template:for"]?.description ?? "", /template/u);
});

test("every attribute row has a description and a documentation link", () => {
  const lacking = Object.entries(table)
    .filter(([, row]) => row.description.trim() === "" || !DOC_HOSTS.some(host => row.url.startsWith(host)))
    .map(([key]) => key);
  assert.deepEqual(lacking, []);
});

// A value text shorter than this is a tag such as "(HTML5)", not a sentence
const MIN_SENTENCE_LENGTH = 16;

test("every value row has a description that is a sentence", () => {
  const lacking = Object.entries(table).flatMap(([key, row]) =>
    Object.entries(row.values ?? {})
      .filter(([, value]) => {
        const text = value.description.trim();
        const isParenthetical = text.startsWith("(") && text.endsWith(")");
        return text.length < MIN_SENTENCE_LENGTH || isParenthetical;
      })
      .map(([value]) => `${key}=${value}`)
  );
  assert.deepEqual(lacking, []);
});

test("every value row has a description", () => {
  const lacking = Object.entries(table).flatMap(([key, row]) =>
    Object.entries(row.values ?? {})
      .filter(([, value]) => value.description.trim() === "")
      .map(([value]) => `${key}=${value}`)
  );
  assert.deepEqual(lacking, []);
});

test("a value takes the sentence its attribute gives it, and an input type its own page", () => {
  assert.equal(table["button:type"]?.values?.["button"]?.description, "The button has no default behavior.");
  assert.equal(table["input:type"]?.values?.["checkbox"]?.url, `${MDN}Elements/input/checkbox`);
});
