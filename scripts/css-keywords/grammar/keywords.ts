import { isInUse, isReleased, membersOf } from "#scripts/web-data/browser-data.ts";

import {
  browserProperties,
  CSS_NAME,
  editorProperties,
  mdnProperties,
  mdnSyntaxes,
  standardProperties,
  standards,
  standardTypes
} from "./sources.ts";
import { grammarParts, PartKind } from "./tokens.ts";

// Which keywords a property takes. An editor's data and mdn-data list what may be written; a standard's grammar also
// has what no browser took up yet, so a keyword of it counts once MDN's browser data has a browser that ships it. What
// a grammar takes from another property (`<'align-content'> <'justify-content'>?`) is read there, by the same rules.

/** The colors that are words of their own: colors have their own table. */
const COLOR_WORDS = new Set(["currentcolor", "transparent"]);
/** Syntaxes that are no keyword list of a property: the colors, and the words of a gradient's `in oklch longer hue`. */
const COLOR_SYNTAXES = new Set([
  "color",
  "color-base",
  "named-color",
  "system-color",
  "deprecated-system-color",
  "color-interpolation-method"
]);

interface Grammar {
  /** The keywords written in it and in the types it names. */
  words: string[];
  /** The functions written in it, by name: `repeat` of `repeat( ... )`. */
  functions: string[];
  /** The properties whose values it takes. */
  properties: string[];
}

/** A function's grammar (`<blur()>`), whose keywords are its arguments, not values of the property. */
const FUNCTION_TYPE = /\(\)$/u;

function read({ syntax, syntaxOf }: { syntax: string; syntaxOf: (type: string) => string | undefined }) {
  const grammar: Grammar = {
    words: [],
    functions: [],
    properties: []
  };
  const seen = new Set<string>();
  const pending = [syntax];
  for (const text of pending) {
    for (const { kind, name } of grammarParts(text)) {
      const isNewType =
        kind === PartKind.TYPE && !FUNCTION_TYPE.test(name) && !COLOR_SYNTAXES.has(name) && !seen.has(name);
      if (kind === PartKind.KEYWORD) {
        grammar.words.push(name);
      } else if (kind === PartKind.FUNCTION) {
        grammar.functions.push(name);
      } else if (kind === PartKind.PROPERTY) {
        grammar.properties.push(name);
      } else if (isNewType) {
        seen.add(name);
        pending.push(syntaxOf(name) ?? "");
      }
    }
  }

  return grammar;
}

/** Whether the browser data names a value by the word an author writes, not a behaviour or a function. */
function isWordOfItsOwn({ word, description }: { word: string; description: string | undefined }) {
  const isBare = description === undefined || description === "" || description === `<code>${word}</code>`;
  return isBare && CSS_NAME.test(word);
}

/** What VS Code's data misspells in justify-self: safe and unsafe. */
const MISSPELLED = new Set(["save", "unsave"]);

/** The names of functions: the browser data lists some by name alone, as it does a keyword. */
const FUNCTIONS = new Set(standards.functions.map(({ name }) => name.replace(FUNCTION_TYPE, "")));

/** The keywords of `property` a browser ships; with `isCurrent`, without those no one should write any more. */
function shippedKeywords({ property, isCurrent = false }: { property: string; isCurrent?: boolean }) {
  return membersOf(browserProperties.get(property))
    .filter(
      ([word, { __compat: compat }]) =>
        (isCurrent ? isInUse(compat) : isReleased(compat)) &&
        !COLOR_WORDS.has(word.toLowerCase()) &&
        isWordOfItsOwn({
          word,
          description: compat?.description
        })
    )
    .map(([word]) => word);
}

/** Whether a browser ships the keyword of a shorthand as the value of one of its longhands. */
function isShippedInLonghand({ property, word }: { property: string; word: string }) {
  return [...browserProperties.keys()].some(
    name =>
      name.startsWith(`${property}-`) &&
      shippedKeywords({
        property: name
      }).includes(word)
  );
}

const known = new Map<string, ReadonlyMap<string, readonly string[]>>();

/** The keywords of `property`, each with the properties whose own grammar has it: itself, or the longhands it takes. */
export function keywordsOf(property: string) {
  const found = known.get(property);
  if (found !== undefined) {
    return found;
  }

  // Set before the grammars are followed, so two properties that name each other end
  const owners = new Map<string, string[]>();
  known.set(property, owners);
  const listed = read({
    syntax: mdnProperties[property]?.syntax ?? "",
    syntaxOf: type => mdnSyntaxes[type]?.syntax
  });
  const standard = read({
    syntax: standardProperties.get(property)?.syntax ?? "",
    syntaxOf: type => standardTypes.get(type)?.syntax
  });
  const shipped = shippedKeywords({ property });
  const isWithBrowserData = browserProperties.has(property);
  const own = [
    ...listed.words,
    ...listed.functions,
    ...(editorProperties.get(property)?.values ?? []).map(({ name }) => name).filter(name => !MISSPELLED.has(name)),
    ...standard.words.filter(
      word =>
        shipped.includes(word) ||
        (isWithBrowserData &&
          isShippedInLonghand({
            property,
            word
          }))
    ),
    // What browsers ship and no grammar writes out, such as the counter styles by name
    ...shippedKeywords({
      property,
      isCurrent: true
    }).filter(word => !FUNCTIONS.has(word))
  ];
  for (const word of own.filter(name => CSS_NAME.test(name))) {
    owners.set(word, [property]);
  }

  for (const longhand of new Set([...listed.properties, ...standard.properties])) {
    for (const [word, names] of keywordsOf(longhand)) {
      const isOwn = owners.get(word)?.includes(property) === true;
      if (!isOwn) {
        owners.set(word, [...new Set([...(owners.get(word) ?? []), ...names])]);
      }
    }
  }

  return owners;
}
