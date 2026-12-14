import type { Migrations } from "#migrate/table/schema.js";

type ShortcutTable = Migrations["shortcut"];

/** What separates the strokes of a chord, in both forms */
const CHORD_SEPARATOR = ",";
const SHOWN_CHORD_SEPARATOR = ", ";
const SNAKE_SEPARATOR = "_";
const STROKE_SEPARATOR = /[\s+-]+/u;

/** Modifiers an editor writes beside the table's, as Chrome spells them */
const MODIFIER_ALIASES: Readonly<Record<string, string>> = {
  cmd: "Command",
  command: "Command",
  macctrl: "MacCtrl",
  ctrl: "Ctrl",
  control: "Ctrl"
};
/** Named keys as Chrome spells them, by their lower-case form */
const NAMED_KEYS = new Map(
  [
    "Up",
    "Down",
    "Left",
    "Right",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "Insert",
    "Delete",
    "Backspace",
    "Enter",
    "Escape",
    "Tab",
    "Space",
    "Comma",
    "Period"
  ].map(name => [name.toLowerCase(), name])
);
const FUNCTION_KEY = /^f\d{1,2}$/iu;
const ALL_CAPS_KEY = /^[A-Z][A-Z0-9_]*$/u;
const PASCAL_KEY = /^[A-Z][A-Za-z0-9]*$/u;

/** The table's pairs the other way round, each key lower-cased; the first listed wins */
function reverse(renames: Readonly<Record<string, string>>) {
  const reversed = new Map<string, string>();
  for (const [chrome, intellij] of Object.entries(renames)) {
    if (!reversed.has(intellij)) {
      reversed.set(intellij, chrome);
    }
  }
  return reversed;
}

/** `PAGE_UP` -> `PageUp`, `NUMPAD0` -> `Numpad0`, `F5` and `C` stay */
function pascalCase(token: string) {
  return token
    .split(SNAKE_SEPARATOR)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join("");
}

function chromeModifier({ token, table }: { token: string; table: ShortcutTable }) {
  const lower = token.toLowerCase();
  const alias = MODIFIER_ALIASES[lower];
  if (alias !== undefined) {
    return alias;
  }

  const chrome = Object.keys(table.modifiers).find(name => name.toLowerCase() === lower);
  return chrome ?? reverse(table.modifiers).get(lower);
}

function chromeKey({ token, table, hasModifier }: { token: string; table: ShortcutTable; hasModifier: boolean }) {
  const fromTable =
    reverse(table.keys).get(token) ?? Object.keys(table.keys).find(name => name.toLowerCase() === token.toLowerCase());
  if (fromTable !== undefined) {
    return fromTable;
  }

  if (token.length === 1 || FUNCTION_KEY.test(token)) {
    return token.toUpperCase();
  }

  const named = NAMED_KEYS.get(token.toLowerCase());
  if (named !== undefined) {
    return named;
  }

  if (ALL_CAPS_KEY.test(token)) {
    return pascalCase(token);
  }

  const isModifiedPascalKey = hasModifier && PASCAL_KEY.test(token);
  return isModifiedPascalKey ? token : undefined;
}

function chromeStroke({ stroke, table }: { stroke: string; table: ShortcutTable }) {
  const tokens = stroke
    .trim()
    .split(STROKE_SEPARATOR)
    .filter(token => token !== "");
  const key = tokens.pop();
  if (key === undefined) {
    return undefined;
  }

  const modifiers = tokens.map(token =>
    chromeModifier({
      token,
      table
    })
  );
  const chromeKeyName = chromeKey({
    token: key,
    table,
    hasModifier: modifiers.length > 0
  });
  const isShortcut = chromeKeyName !== undefined && modifiers.every(modifier => modifier !== undefined);
  return isShortcut ? [...modifiers, chromeKeyName].join(table.separator) : undefined;
}

/**
 * Writes a keystroke string in Chrome's `suggested_key` form (`Ctrl+Alt+C`, `Ctrl+K, Ctrl+C`) with the table's
 * `shortcut` rows: IntelliJ's `control alt C`, a lower-case `ctrl+alt+c` and `cmd+alt+k` all convert. Text that is not
 * modifiers and one key, such as a `when` clause, is not a shortcut and comes back undefined
 * @example
 * toChromeShortcut({ shortcut: "control alt C", table: migrations.shortcut }); // "Ctrl+Alt+C"
 * toChromeShortcut({ shortcut: "editorTextFocus && x == y", table: migrations.shortcut }); // undefined
 */
export function toChromeShortcut({ shortcut, table }: { shortcut: string; table: ShortcutTable }) {
  const strokes = shortcut.split(CHORD_SEPARATOR).map(stroke =>
    chromeStroke({
      stroke,
      table
    })
  );
  return strokes.every(stroke => stroke !== undefined) ? strokes.join(SHOWN_CHORD_SEPARATOR) : undefined;
}
