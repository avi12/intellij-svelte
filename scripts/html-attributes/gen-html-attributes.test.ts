import assert from "node:assert/strict";
import { test } from "node:test";

import { htmlAttributeTable } from "./gen-html-attributes.ts";

const MDN = "https://developer.mozilla.org/docs/Web/HTML/Reference/";
const DOC_HOSTS = ["https://developer.mozilla.org/docs/Web/", "https://www.w3.org/TR/wai-aria"];
const table = htmlAttributeTable().attributes;

test("every attribute row has a description and a documentation link", () => {
  const lacking = Object.entries(table)
    .filter(([, row]) => row.description.trim() === "" || !DOC_HOSTS.some(host => row.url.startsWith(host)))
    .map(([key]) => key);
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
