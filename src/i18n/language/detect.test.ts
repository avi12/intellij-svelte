import assert from "node:assert/strict";
import test from "node:test";

import { detectLanguage } from "./detect.ts";

test("script decides Hebrew and Cyrillic", () => {
  assert.equal(detectLanguage("שלום עולם").languages[0]?.language, "he");
  assert.equal(detectLanguage("Привет мир").languages[0]?.language, "ru");
});

test("Latin text is told apart by common words", () => {
  assert.equal(detectLanguage("The cat is on the mat and that is for sure").languages[0]?.language, "en");
  assert.equal(detectLanguage("Le chat est dans la maison avec une souris").languages[0]?.language, "fr");
});

test("no letters means no language", () => {
  assert.deepEqual(detectLanguage("1234 !!"), {
    isReliable: false,
    languages: []
  });
});
