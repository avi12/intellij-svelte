import assert from "node:assert/strict";
import test from "node:test";

import { i18n as globalI18n } from "./global.ts";
import { bidiOf, localeChain } from "./language/locale.ts";
import { setUILanguage } from "./language/ui-language.ts";
import { defineI18n } from "./messages.ts";

const english = {
  hello: {
    message: "Hello, $NAME$!",
    placeholders: {
      name: {
        content: "$1",
        example: "Avi"
      }
    }
  },
  price: {
    message: "Costs $$$1 for $2"
  },
  plain: {
    message: "Plain"
  }
} as const;
const hebrew = {
  hello: {
    message: "שלום, $NAME$!",
    placeholders: {
      name: {
        content: "$1"
      }
    }
  }
} as const;
const i18n = defineI18n({
  catalogs: {
    en: english,
    he: hebrew,
    ["pt_BR"]: {
      plain: {
        message: "Simples"
      }
    }
  },
  defaultLocale: "en",
  extensionId: "dev.example"
});

test("a placeholder and a slot fill, and $$ is a dollar", () => {
  setUILanguage("en-US");
  assert.equal(i18n.getMessage("hello", "Avi"), "Hello, Avi!");
  assert.equal(i18n.getMessage("price", ["5", "two"]), "Costs $5 for two");
});

test("a locale falls back xx_YY, xx, default", () => {
  setUILanguage("pt-BR");
  assert.equal(i18n.getMessage("plain"), "Simples");
  assert.equal(i18n.getMessage("hello", "Avi"), "Hello, Avi!");
  setUILanguage("he-IL");
  assert.equal(i18n.getMessage("hello", "אבי"), "שלום, אבי!");
  assert.deepEqual(
    localeChain({
      locale: "he-IL",
      defaultLocale: "en"
    }),
    ["he_IL", "he", "en"]
  );
});

test("a missing name is empty, as in Chrome", () => {
  assert.equal(
    i18n.getMessageIn({
      name: "nothing",
      locale: "en"
    }),
    ""
  );
});

test("the predefined messages follow the language", () => {
  setUILanguage("he");
  assert.equal(i18n.getMessage("@@bidi_dir"), "rtl");
  assert.equal(i18n.getMessage("@@bidi_reversed_dir"), "ltr");
  assert.equal(i18n.getMessage("@@bidi_start_edge"), "right");
  assert.equal(i18n.getMessage("@@bidi_end_edge"), "left");
  assert.equal(i18n.getMessage("@@ui_locale"), "he");
  assert.equal(i18n.getMessage("@@extension_id"), "dev.example");
  assert.equal(bidiOf("en_US"), "ltr");
  setUILanguage("en");
});

test("accept languages list the UI language then its fallbacks", () => {
  setUILanguage("he-IL");
  assert.deepEqual(i18n.getAcceptLanguages(), ["he-IL", "he", "en"]);
  setUILanguage("en");
});

test("the global i18n answers from what configure installed", () => {
  globalI18n.configure({
    defaultLocale: "en",
    catalogs: {
      en: {
        hi: {
          message: "Hi $1"
        }
      }
    }
  });
  assert.equal(globalI18n.getMessage("hi", "there"), "Hi there");
});
