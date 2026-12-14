import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { toChromeShortcut } from "#migrate/passes/shortcut.js";
import { MIGRATIONS } from "#migrate/table/schema.js";

const TABLE = MIGRATIONS.parse(
  JSON.parse(readFileSync(new URL("../../../../src/migrations/migrations.json", import.meta.url), "utf8"))
).shortcut;

const CASES = [
  ["control alt C", "Ctrl+Alt+C"],
  ["control K, control C", "Ctrl+K, Ctrl+C"],
  ["shift meta PAGE_UP", "Shift+Command+PageUp"],
  ["alt F5", "Alt+F5"],
  ["control NUMPAD0", "Ctrl+Numpad0"],
  ["control BACK_SPACE", "Ctrl+Backspace"],
  ["meta BACK_QUOTE", "Command+Backquote"],
  ["shift ESCAPE", "Shift+Escape"]
] as const;

describe("toChromeShortcut", () => {
  for (const [intellij, chrome] of CASES) {
    it(`turns "${intellij}" into "${chrome}"`, () => {
      assert.equal(
        toChromeShortcut({
          shortcut: intellij,
          table: TABLE
        }),
        chrome
      );
    });

    it(`leaves "${chrome}" as it is`, () => {
      assert.equal(
        toChromeShortcut({
          shortcut: chrome,
          table: TABLE
        }),
        chrome
      );
    });
  }

  it("writes lower-case and mac forms as Chrome does", () => {
    const lower = toChromeShortcut({
      shortcut: "ctrl+alt+n",
      table: TABLE
    });
    const mac = toChromeShortcut({
      shortcut: "cmd+alt+k",
      table: TABLE
    });
    assert.equal(lower, "Ctrl+Alt+N");
    assert.equal(mac, "Command+Alt+K");
  });

  it("leaves text that is not a shortcut alone, such as a when clause", () => {
    for (const text of ["editorTextFocus && resourceLangId == svelte", "editorHasSelection", "!inputFocus"]) {
      const converted = toChromeShortcut({
        shortcut: text,
        table: TABLE
      });
      assert.equal(converted, undefined);
    }
  });
});
