import { readFileSync } from "node:fs";

import { z } from "zod";

import { keywordsOf } from "./grammar/keywords.ts";
import { editorProperties, mdnProperties, propertyNames, standardProperties } from "./grammar/sources.ts";
import { grammarParts, PartKind } from "./grammar/tokens.ts";
import { roleOf } from "./roles/roles.ts";

// What each keyword of a property does, in a sentence and with the property whose MDN page says it. A sentence comes
// from the first of these that has one: VS Code's CSS data, the property's MDN page (mdn-values.json) or the page of a
// property it is a twin of, the sentences of roles/, the longhand the keyword belongs to, and the page of a property
// that takes the same named syntax. A keyword none of them words is a gap, which the generator and a test name.

const MDN_VALUES = "scripts/css-keywords/mdn-values.json";
const mdnValues = z
  .record(z.string(), z.record(z.string(), z.string()))
  .parse(JSON.parse(readFileSync(MDN_VALUES, "utf8")));

/** Whether MDN has a page of the property, as its value list was read from there. */
export function hasMdnPage(property: string) {
  return mdnValues[property] !== undefined;
}

/** The prefix of a browser's own name. */
export const VENDOR_PREFIX = /^-(?:webkit|moz|ms|o)-/u;
// What a source says of a value when it has nothing to say
const EMPTY_DESCRIPTION = /^(?:the\s+)?(?:default|initial)\s+value\.?$/iu;
// A sentence whose rest is a list or a second paragraph on the page
const CUT_OFF = /[:,;]\s*$/u;

function saysNothing(description: string) {
  return EMPTY_DESCRIPTION.test(description) || CUT_OFF.test(description);
}

// The sides and axes a longhand is named by: border-top-style and border-style take the same keywords
const SIDE_TOKENS = new Set(["top", "right", "bottom", "left", "block", "inline", "start", "end"]);
const APPEARANCE_PROPERTY = /(?:^|-)appearance$/u;

/** A value of a property. */
export interface CssKeyword {
  property: string;
  keyword: string;
}

/** A sentence on a keyword, and the property whose MDN page has it, when one does. */
export interface KeywordText {
  description: string;
  page?: string;
}

/** What a page says of the keyword; an empty description when it has an anchor for it and nothing to say. */
function textOn({ page, keyword }: { page: string; keyword: string }) {
  const description = mdnValues[page]?.[keyword];
  return description === undefined
    ? undefined
    : ({
        description: saysNothing(description) ? "" : description,
        page
      } satisfies KeywordText);
}

/** The first page that has the keyword, in the order of `pages`. */
function firstText({ pages, keyword }: { pages: readonly string[]; keyword: string }) {
  for (const page of pages) {
    const text = textOn({
      page,
      keyword
    });
    if (text !== undefined) {
      return text;
    }
  }

  return undefined;
}

// A property without its vendor prefix, sides and axes: the family its keywords are shared with.
function familyOf(name: string) {
  return name
    .replace(VENDOR_PREFIX, "")
    .split("-")
    .filter(part => !SIDE_TOKENS.has(part))
    .join("-");
}

/** The property's own page, then the unprefixed one's, then a sibling's (border-top-style has border-style's words). */
function ownText({ property, keyword }: CssKeyword) {
  const family = familyOf(property);
  const siblings = Object.keys(mdnValues).filter(name => name !== property && familyOf(name) === family);
  return firstText({
    pages: [property, property.replace(VENDOR_PREFIX, ""), ...siblings],
    keyword
  });
}

/** A longhand's own longhands say what it says again: background-position-x after background-position. */
function withoutInner(names: readonly string[]) {
  return names.filter(name => !names.some(other => name.startsWith(`${other}-`)));
}

/** The longhands whose value the keyword of a shorthand is, by the grammars, else by the name (background-repeat). */
function longhandsOf({ property, keyword }: CssKeyword) {
  const owners = (keywordsOf(property).get(keyword) ?? []).filter(owner => owner !== property);
  const prefix = `${property.replace(VENDOR_PREFIX, "")}-`;
  return owners.length > 0
    ? owners
    : withoutInner(propertyNames().filter(name => name.startsWith(prefix) && keywordsOf(name).has(keyword)));
}

/** The page of the one longhand that takes the keyword of a shorthand, or of that one's own longhand. */
function longhandPage({ property, keyword }: CssKeyword) {
  let name: string | undefined = property;
  let text: KeywordText | undefined;
  while (name !== undefined && text === undefined) {
    const [only, ...others] = longhandsOf({
      property: name,
      keyword
    });
    name = others.length === 0 ? only : undefined;
    text =
      name === undefined
        ? undefined
        : ownText({
            property: name,
            keyword
          });
  }

  return text;
}

/** What the keyword means in the one longhand of a shorthand that has it, or in each when they say the same. */
function longhandText({ property, keyword }: CssKeyword) {
  const texts: (KeywordText | undefined)[] = longhandsOf({
    property,
    keyword
  }).map(longhand =>
    describeKeyword({
      property: longhand,
      keyword
    })
  );
  const [first] = texts;
  const isAgreed = first !== undefined && texts.every(text => text?.description === first.description);
  return isAgreed ? first : undefined;
}

/** The named syntaxes of properties: `<content-distribution>`, not the plain types any property may take. */
const PLAIN_TYPES = new Set([
  "length",
  "percentage",
  "length-percentage",
  "number",
  "integer",
  "string",
  "url",
  "time",
  "angle",
  "image",
  "color",
  "custom-ident",
  "dashed-ident",
  "flex",
  "resolution",
  "ratio",
  "position",
  "basic-shape",
  "shape-box",
  "easing-function"
]);

function typesOf(property: string) {
  const syntax = mdnProperties[property]?.syntax ?? standardProperties.get(property)?.syntax ?? "";
  return grammarParts(syntax)
    .filter(({ kind, name }) => kind === PartKind.TYPE && !PLAIN_TYPES.has(name))
    .map(({ name }) => name);
}

/**
 * What the keyword means in the property that shares the most words with this one and a named syntax with it
 * (justify-items takes justify-content's `<content-position>` words), or nothing: a keyword is never borrowed by its
 * name alone.
 */
function similarText({ property, keyword }: CssKeyword) {
  const own = new Set(typesOf(property));
  const words = new Set(property.replace(VENDOR_PREFIX, "").split("-"));
  function shared(name: string) {
    return name.split("-").filter(word => words.has(word)).length;
  }

  const pages = Object.keys(mdnValues)
    .filter(name => shared(name) > 0 && typesOf(name).some(type => own.has(type)))
    .toSorted((left, right) => shared(right) - shared(left) || left.localeCompare(right));
  return firstText({
    pages,
    keyword
  });
}

function editorText({ property, keyword }: CssKeyword) {
  const description =
    editorProperties
      .get(property)
      ?.values.find(({ name }) => name === keyword)
      ?.description.trim() ?? "";
  return saysNothing(description) ? "" : description;
}

function widgetText({ property, keyword }: CssKeyword) {
  return APPEARANCE_PROPERTY.test(property)
    ? `Draws the element as the platform's ${keyword.replace(VENDOR_PREFIX, "").replaceAll("-", " ")} widget.`
    : undefined;
}

/** The sentence on a keyword and the page it is on; undefined when nothing words it. */
export function describeKeyword(value: CssKeyword) {
  const mdn = ownText(value) ?? longhandPage(value);
  const description = editorText(value) || mdn?.description || roleOf(value) || widgetText(value);
  if (description === undefined) {
    return [longhandText(value), similarText(value)].find(text => text !== undefined && text.description !== "");
  }

  return {
    description,
    ...(mdn?.page === undefined ? {} : { page: mdn.page })
  } satisfies KeywordText;
}
