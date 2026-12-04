import assert from "node:assert/strict";
import test from "node:test";

import { CATALOGS, DETECT_CASES, EXTENSION_ID, MESSAGE_CASES, UI_LANGUAGE_CASES } from "./conformance.cases.ts";
import { getUILanguage, setUILanguage } from "./language/ui-language.ts";
import { defineI18n } from "./messages.ts";

const i18n = defineI18n({
  catalogs: CATALOGS,
  defaultLocale: "en",
  extensionId: EXTENSION_ID
});

for (const [title, locale, name, substitutions, expected] of MESSAGE_CASES) {
  test(`chrome.i18n conformance: ${title}`, () => {
    assert.equal(
      i18n.getMessageIn({
        name,
        locale,
        substitutions
      }),
      expected
    );
  });
}

for (const [given, expected] of UI_LANGUAGE_CASES) {
  test(`chrome.i18n conformance: getUILanguage after ${given}`, () => {
    setUILanguage(given);
    assert.equal(getUILanguage(), expected);
  });
}

for (const [text, language] of DETECT_CASES) {
  test(`chrome.i18n conformance: detectLanguage of ${language}`, () => {
    assert.equal(i18n.detectLanguage(text).languages[0]?.language, language);
  });
}
