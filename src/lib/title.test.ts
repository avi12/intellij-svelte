import assert from "node:assert/strict";
import { test } from "node:test";

import { nameToWords, nameWords, sentenceOf, titleOf } from "./title.ts";

test("an acronym run keeps its capitals and ends before the word that follows it", () => {
  assert.equal(nameToWords("AccentAAFillColorDefaultBrush"), "accent AA fill color default brush");
  assert.equal(nameToWords("XMLHttpRequest"), "XML http request");
  assert.equal(nameToWords("ShowUIHints"), "show UI hints");
  assert.equal(nameToWords("toRGB"), "to RGB");
  assert.equal(nameToWords("RGBA"), "RGBA");
});

test("kebab, snake, camel and Pascal case all split into the same words", () => {
  for (const name of ["control-corner-radius", "control_corner_radius", "controlCornerRadius", "ControlCornerRadius"]) {
    assert.equal(nameToWords(name), "control corner radius", name);
  }

  assert.equal(nameToWords("--card-background-fill-color-default"), "card background fill color default");
});

test("a number is a word of its own, on either side of letters", () => {
  assert.equal(nameToWords("SystemAccentColorLight2"), "system accent color light 2");
  assert.equal(nameToWords("grid12Column"), "grid 12 column");
  assert.equal(nameToWords("UI2Text"), "UI 2 text");
  assert.deepEqual(nameWords("h264"), ["h", "264"]);
});

test("a name without letters or digits has no words", () => {
  assert.deepEqual(nameWords("--"), []);
  assert.equal(nameToWords(""), "");
});

test("titles and sentences read the same words", () => {
  assert.equal(titleOf("my-plugin"), "My Plugin");
  assert.equal(titleOf("AccentAAFill"), "Accent AA Fill");
  assert.equal(sentenceOf("maxLength"), "Max length");
  assert.equal(sentenceOf("todo-lines"), "Todo lines");
});
