import type { Migrations } from "#migrate/table/schema.js";

type ShortcutTable = Migrations["shortcut"];

/** What separates the strokes of a chord, in both forms */
const CHORD_SEPARATOR = ",";
const SHOWN_CHORD_SEPARATOR = ", ";
const SNAKE_SEPARATOR = "_";

/** IntelliJ token to Chrome token; the first Chrome token listed for an IntelliJ token wins */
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

/** A stroke already in Chrome form: one token with no space and no underscore (`Ctrl+K`, `F5`) */
function isChromeStroke(stroke: string) {
  return stroke.length > 0 && !/[\s_]/u.test(stroke);
}

/**
 * Whether a shortcut string is already in Chrome form, so the transform leaves it alone
 * @example
 * isChromeShortcut("Ctrl+K, Ctrl+C"); // true
 * isChromeShortcut("control K, control C"); // false
 */
export function isChromeShortcut(shortcut: string) {
  return shortcut.split(CHORD_SEPARATOR).every(stroke => isChromeStroke(stroke.trim()));
}

/**
 * Converts an IntelliJ keystroke string to Chrome's `suggested_key` form with the table's `shortcut` rows; a string
 * already in Chrome form comes back as it is
 * @example
 * const chrome = toChromeShortcut({ shortcut: "control alt C", table: migrations.shortcut });
 * console.log(chrome); // "Ctrl+Alt+C"
 */
export function toChromeShortcut({ shortcut, table }: { shortcut: string; table: ShortcutTable }) {
  if (isChromeShortcut(shortcut)) {
    return shortcut;
  }

  const modifiers = reverse(table.modifiers);
  const keys = reverse(table.keys);
  return shortcut
    .split(CHORD_SEPARATOR)
    .map(stroke =>
      stroke
        .trim()
        .split(/\s+/u)
        .map(token => modifiers.get(token) ?? keys.get(token) ?? pascalCase(token))
        .join(table.separator)
    )
    .join(SHOWN_CHORD_SEPARATOR);
}
