import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { isChromeShortcut, toChromeShortcut } from "#migrate/passes/shortcut.js";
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

  it("reads a single token with no space or underscore as Chrome form", () => {
    assert.equal(isChromeShortcut("F5"), true);
    assert.equal(isChromeShortcut("PAGE_UP"), false);
  });
});
