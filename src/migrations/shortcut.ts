// Shortcuts are written as Chrome's `suggested_key` writes them (`Ctrl+Alt+C`); the IDE's keymap wants `control alt C`.

import { MIGRATIONS } from "./table.ts";

const { separator, modifiers, keys } = MIGRATIONS.shortcut;
const CHORD_SEPARATOR = ",";

// `Ctrl+Shift+PageUp`: Pascal-case words joined by the separator; one word alone is a key (`F5`)
const CHROME_KEYSTROKE = /^[A-Z][A-Za-z0-9]*(?:\+[A-Z][A-Za-z0-9]*)*$/u;
const WORD_BOUNDARY = /(?<lower>[a-z])(?<upper>[A-Z])/gu;

function keyOf(key: string) {
  return keys[key] ?? key.replaceAll(WORD_BOUNDARY, "$<lower>_$<upper>").toUpperCase();
}

function keystrokeOf(chrome: string) {
  const parts = chrome.split(separator);
  const key = parts.pop() ?? "";
  return [...parts.map(modifier => modifiers[modifier] ?? modifier.toLowerCase()), keyOf(key)].join(" ");
}

/**
 * Whether a shortcut is written in Chrome's form: every keystroke `+`-joined words (`Ctrl+K, Ctrl+C`).
 *
 * @example
 * isChromeShortcut("Ctrl+Alt+C"); // true
 * isChromeShortcut("control alt C"); // false
 * @param shortcut - One shortcut, one keystroke or two with a comma between them.
 * @returns Whether it is Chrome's form, which `keymapShortcut` turns into the keymap's.
 */
export function isChromeShortcut(shortcut: string) {
  return shortcut.split(CHORD_SEPARATOR).every(keystroke => CHROME_KEYSTROKE.test(keystroke.trim()));
}

/**
 * A shortcut as the keymap writes it, from Chrome's form; one in the keymap's own form is returned as it is.
 *
 * @example
 * keymapShortcut("Ctrl+Alt+C"); // "control alt C"
 * keymapShortcut("Ctrl+K, Ctrl+C"); // "control K, control C"
 * @param shortcut - One shortcut.
 * @returns The keystrokes the keymap's `keyboard-shortcut` takes, comma-separated.
 */
export function keymapShortcut(shortcut: string) {
  if (!isChromeShortcut(shortcut)) {
    return shortcut;
  }

  return shortcut
    .split(CHORD_SEPARATOR)
    .map(keystroke => keystrokeOf(keystroke.trim()))
    .join(`${CHORD_SEPARATOR} `);
}
