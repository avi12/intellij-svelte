import { readFileSync } from "node:fs";

import { z } from "zod";

import { editorData, standards } from "#scripts/css-keywords/grammar/sources.ts";
import { cssData, isReleased, membersOf, pageOf } from "#scripts/web-data/browser-data.ts";
import type { CompatStatement, Identifier } from "#scripts/web-data/browser-data.ts";
import { SymbolKind } from "#src/language/documentation/symbol-kind.js";

import { SENTENCES } from "./sentences.ts";

// The names of CSS that are no property and no keyword, each with the page that explains it: the functions, at-rules,
// pseudo-classes and pseudo-elements a browser ships. A name is spelled as the standards spell it, `oklch()`,
// `:nth-child()`, `@media`, which is also how `symbolAt` names what is under the pointer.

/** What a name has around it that its key in the browser data has not. */
const MARKS = /^(?:::?|@)|\(\)$/gu;
/** The keys the browser data has a function under when it is not the function's own name. */
const FUNCTION_KEYS: Readonly<Record<string, string>> = {
  hsla: "hsl",
  linear: "linear-function",
  rgba: "rgb"
};

/** A name and what browsers do with it. */
interface CssSymbol {
  kind: SymbolKind;
  name: string;
  compat: CompatStatement | undefined;
}

/** Every entry under `identifier`, the closest ones first. */
function entriesUnder(identifier: Identifier) {
  const entries = membersOf(identifier);
  for (const [, inner] of entries) {
    entries.push(...membersOf(inner));
  }

  return entries.flatMap(([key, { __compat: compat }]) =>
    compat === undefined
      ? []
      : [
          {
            key,
            compat
          }
        ]
  );
}

function functions() {
  const inTypes = entriesUnder(cssData.types);
  const inProperties = entriesUnder(cssData.properties);
  return [...new Set(standards.functions.map(({ name }) => name))].map(name => {
    const word = name.replaceAll(MARKS, "");
    const key = FUNCTION_KEYS[word] ?? word;
    const found =
      inTypes.find(entry => entry.key === key && isReleased(entry.compat)) ??
      inProperties.find(entry => entry.key === key && entry.compat.description === `<code>${name}</code>`);
    return {
      kind: SymbolKind.CSS_FUNCTION,
      name,
      compat: found?.compat
    } satisfies CssSymbol;
  });
}

/** The names an editor and the standards have, with the parentheses the standards write and an editor leaves out. */
function spelled({ editor, standard }: { editor: readonly { name: string }[]; standard: readonly { name: string }[] }) {
  const names = new Set(standard.map(({ name }) => name));
  const all = editor.map(({ name }) => {
    const isFunction = !names.has(name) && names.has(`${name}()`);
    return isFunction ? `${name}()` : name;
  });
  return [...new Set([...all, ...names])];
}

function atRules() {
  // The at-rules inside another one, `@top-left` in `@page`, stand among its descriptors
  const nested = entriesUnder(cssData.atRules);
  return spelled({
    editor: editorData.atDirectives,
    standard: standards.atrules
  }).map(name => {
    const key = name.replaceAll(MARKS, "");
    const inner = nested.find(
      ({ key: other, compat }) => other === key && compat.description?.startsWith(`<code>${name}</code>`)
    );
    return {
      kind: SymbolKind.CSS_AT_RULE,
      name,
      compat: cssData.atRules[key]?.__compat ?? inner?.compat
    } satisfies CssSymbol;
  });
}

function pseudos() {
  const { selectors } = cssData;
  return spelled({
    editor: [...editorData.pseudoClasses, ...editorData.pseudoElements],
    standard: standards.selectors.filter(({ name }) => name.startsWith(":"))
  }).map(name => {
    const key = name.replaceAll(MARKS, "");
    const asFunction = name.endsWith("()") ? selectors[`${key}function`] : undefined;
    return {
      kind: SymbolKind.CSS_PSEUDO,
      name,
      compat: (asFunction ?? selectors[key])?.__compat
    } satisfies CssSymbol;
  });
}

/** The names a browser ships. */
function shippedSymbols() {
  return [...functions(), ...atRules(), ...pseudos()].filter(({ compat }) => isReleased(compat));
}

/** The MDN page of each name that has one. */
export function symbolPages() {
  return new Map(
    shippedSymbols().flatMap(({ name, compat }) =>
      compat?.mdn_url === undefined ? [] : [[name, compat.mdn_url] as const]
    )
  );
}

const MDN_NAMES = "scripts/css-keywords/mdn-names.json";

/** Every name with its sentence, written here or on its MDN page, and the page it links to. */
export function describedSymbols() {
  const mdnNames = z.record(z.string(), z.string()).parse(JSON.parse(readFileSync(MDN_NAMES, "utf8")));
  return shippedSymbols().map(({ kind, name, compat }) => ({
    kind,
    name,
    description: SENTENCES.get(name) ?? mdnNames[name] ?? "",
    url: pageOf(compat) ?? ""
  }));
}
