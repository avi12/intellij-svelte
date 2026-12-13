import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";

import { z } from "zod";

import { roleOf } from "./roles.ts";

// Writes the table the host documents every CSS keyword value from, so each row of a CSS value completion has a page
// with a link, whether a plugin suggests it or only the IDE does:
//   bun run gen:css-keywords           regenerate
//   bun run gen:css-keywords --check   fail when the file is not what the data gives
// Sources: the browser CSS data of @vscode/web-custom-data (keywords, their descriptions, the MDN page of each
// property) and the named colours of mdn-data.

const OUTPUT = "host/src/main/resources/intellij-svelte/css-keywords.json";
const MDN_CSS = "https://developer.mozilla.org/docs/Web/CSS/";
const NAMED_COLOR_URL = `${MDN_CSS}named-color`;
const KEYWORD = /^-?[a-z][a-z0-9-]*$/iu;
const SYNTAX_REFERENCE = /^<([a-z][a-z0-9-]*)>$/u;
const SYNTAX_DEPTH = 4;
const SYNTAX_SEPARATORS = /[\s|&[\]?*+#!,(){}/]+/u;
// Syntaxes that are not keyword lists of a property: colours have their own table
const COLOR_SYNTAXES = new Set(["color", "color-base", "named-color", "deprecated-system-color"]);
const GLOBAL_KEYWORDS = {
  inherit: "Takes the value its parent element has.",
  initial: "Takes the property's initial value, the one the CSS specification names for it.",
  unset: "Acts as inherit for a property that inherits, and as initial for one that does not.",
  revert: "Rolls the property back to the value the previous cascade origin gives it.",
  "revert-layer": "Rolls the property back to the value the previous cascade layer gives it."
};
const COLOR_EXTRAS = {
  transparent: {
    description: "A fully transparent colour: the background or border shows through.",
    url: `${MDN_CSS}named-color#transparent`
  },
  currentColor: {
    description: "The value of the element's color property, so the colour follows the text.",
    url: `${MDN_CSS}color_value#currentcolor_keyword`
  }
};
// "the foo CSS property enables ...": what follows the subject
const SUMMARY_SUBJECT =
  /^(?:the\s+)?\S+\s+(?:CSS\s+)?(?:shorthand\s+)?property\s+(?:is\s+a\s+shorthand\s+that\s+)?(\S.*)$/iu;
// What the browser data says of a value when it has nothing to say
const EMPTY_DESCRIPTION = /^(?:the\s+)?(?:default|initial)\s+value\.?$/iu;
const MAX_SENTENCE = 160;
const MAX_SIBLINGS = 4;
const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const APPEARANCE_PROPERTY = /(?:^|-)appearance$/u;
const MDN_VALUES = "scripts/css-keywords/mdn-values.json";
// The sides and axes a longhand is named by: border-top-style and border-style take the same keywords
const SIDE_TOKENS = new Set(["top", "right", "bottom", "left", "block", "inline", "start", "end"]);
const VENDOR_PREFIX = /^-(?:webkit|moz|ms|o)-/u;

const require = createRequire(import.meta.url);
const cssDataSchema = z.object({
  properties: z.array(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      values: z
        .array(
          z.object({
            name: z.string(),
            description: z.string().optional()
          })
        )
        .default([]),
      references: z.array(z.object({ url: z.string() })).default([])
    })
  )
});
const syntaxesSchema = z.record(z.string(), z.object({ syntax: z.string() }));
const mdnPropertiesSchema = z.record(z.string(), z.object({ syntax: z.string() }));

// The bare keywords a syntax lists, following the syntaxes it names (not the colour ones), so a property the browser
// data gives no value list still has its keywords.
function syntaxKeywords({ syntax, syntaxes }: { syntax: string; syntaxes: Record<string, { syntax: string }> }) {
  const found: string[] = [];
  const pending = [
    {
      text: syntax,
      depth: SYNTAX_DEPTH
    }
  ];
  for (const { text, depth } of pending) {
    for (const token of text.split(SYNTAX_SEPARATORS)) {
      const name = SYNTAX_REFERENCE.exec(token)?.[1];
      const isKeyword = name === undefined && KEYWORD.test(token);
      if (isKeyword) {
        found.push(token);
      }

      const referenced = name === undefined ? undefined : syntaxes[name]?.syntax;
      const isFollowed = referenced !== undefined && !COLOR_SYNTAXES.has(name ?? "") && depth > 0;
      if (isFollowed) {
        pending.push({
          text: referenced,
          depth: depth - 1
        });
      }
    }
  }

  return found;
}

// The keywords of a plain `a | b | c` syntax.
function alternatives(syntax: string | undefined) {
  return (syntax ?? "")
    .split("|")
    .map(each => each.trim())
    .filter(each => KEYWORD.test(each));
}

function readJson(id: string) {
  return JSON.parse(readFileSync(require.resolve(id), "utf8"));
}

const mdnValuesSchema = z.record(z.string(), z.record(z.string(), z.string()));

// A property without its vendor prefix, sides and axes: the family its keywords are shared with.
function familyOf(name: string) {
  return name
    .replace(VENDOR_PREFIX, "")
    .split("-")
    .filter(part => !SIDE_TOKENS.has(part))
    .join("-");
}

// What MDN says of a keyword of a property: its own page first, then the unprefixed one, then a sibling of the same
// family (border-top-style takes border-style's words); with the property whose page says it.
function mdnDescription({
  property,
  keyword,
  mdnValues
}: {
  property: string;
  keyword: string;
  mdnValues: Record<string, Record<string, string>>;
}) {
  const unprefixed = property.replace(VENDOR_PREFIX, "");
  const family = familyOf(property);
  const candidates = [
    property,
    unprefixed,
    ...Object.keys(mdnValues).filter(name => name !== property && familyOf(name) === family)
  ];
  for (const page of candidates) {
    const description = mdnValues[page]?.[keyword];
    if (description !== undefined) {
      return {
        description,
        page
      };
    }
  }

  // A shorthand takes the word of the one longhand that has it (background: repeat is background-repeat's repeat)
  const longhands = Object.keys(mdnValues).filter(
    name => name.startsWith(`${unprefixed}-`) && mdnValues[name]?.[keyword] !== undefined
  );
  const only = longhands.length === 1 ? longhands[0] : undefined;
  if (only === undefined) {
    return undefined;
  }

  return {
    description: mdnValues[only]?.[keyword] ?? "",
    page: only
  };
}

// The named syntaxes a property's syntax is built from (<content-distribution>), without the plain value types.
const PLAIN_SYNTAXES = new Set([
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

function syntaxReferences(syntax: string) {
  return new Set(
    [...syntax.matchAll(/<([a-z][a-z0-9-]*)>/gu)]
      .map(([, name]) => name ?? "")
      .filter(name => !PLAIN_SYNTAXES.has(name))
  );
}

// What MDN says of the keyword in the property that shares the most words with this one and a named syntax with it
// (justify-items takes justify-content's <content-position> words), or nothing: a keyword is never borrowed by
// its name alone.
function similarDescription({
  property,
  keyword,
  mdnValues,
  syntaxOf
}: {
  property: string;
  keyword: string;
  mdnValues: Record<string, Record<string, string>>;
  syntaxOf: (name: string) => string;
}) {
  const own = syntaxReferences(syntaxOf(property));
  const words = new Set(property.replace(VENDOR_PREFIX, "").split("-"));
  function shared(name: string) {
    return name.split("-").filter(word => words.has(word)).length;
  }

  const best = Object.keys(mdnValues)
    .filter(
      name =>
        mdnValues[name]?.[keyword] !== undefined &&
        shared(name) > 0 &&
        [...syntaxReferences(syntaxOf(name))].some(reference => own.has(reference))
    )
    .toSorted((left, right) => shared(right) - shared(left) || left.localeCompare(right))[0];
  if (best === undefined) {
    return undefined;
  }

  return {
    description: mdnValues[best]?.[keyword] ?? "",
    page: best
  };
}

// A last description for a keyword neither source words: its role in the property, from the property's own summary.
function derivedDescription({
  property,
  keyword,
  summary,
  siblings
}: {
  property: string;
  keyword: string;
  summary: string;
  siblings: string[];
}) {
  const global = Object.entries(GLOBAL_KEYWORDS).find(([name]) => name === keyword)?.[1];
  if (global !== undefined) {
    return global;
  }

  const role = roleOf({
    property,
    keyword
  });
  if (role !== undefined) {
    return role;
  }

  const isWidget = APPEARANCE_PROPERTY.test(property);
  if (isWidget) {
    return `Draws the element as the platform's ${keyword.replace(VENDOR_PREFIX, "").replaceAll("-", " ")} widget.`;
  }

  const rest = SUMMARY_SUBJECT.exec(summary)?.[1];
  const about = firstSentence(rest ?? summary);
  if (about === "") {
    return siblings.length === 0
      ? `Sets ${property} to ${keyword}.`
      : `Sets ${property} to ${keyword}; the other keywords are ${siblings.slice(0, MAX_SIBLINGS).join(", ")}.`;
  }

  const lead = rest === undefined ? `${property}: ` : "This property ";
  return `Sets ${property} to ${keyword}. ${lead}${about.charAt(0).toLowerCase()}${about.slice(1)}.`;
}

// A description with something to say: not empty, not just "The default value."
function usable(description: string | undefined) {
  const text = description ?? "";
  return EMPTY_DESCRIPTION.test(text) ? "" : text;
}

// The first sentence of [text], without its full stop.
function firstSentence(text: string) {
  const sentence = /^(.+?)(?:[.!?](?:\s|$)|$)/u.exec(text)?.[1] ?? text;
  if (sentence.length <= MAX_SENTENCE) {
    return sentence;
  }

  const clause = sentence.split(/,| by | where | so that /u)[0] ?? sentence;
  return clause.length > MAX_SENTENCE ? clause.slice(0, MAX_SENTENCE).replace(/\s+\S*$/u, "") : clause;
}

function colorHexes() {
  const names: { default: Record<string, number[]> } = require("color-name");
  return Object.fromEntries(
    Object.entries(names.default).map(([name, [red = 0, green = 0, blue = 0]]) => [
      name,
      `#${[red, green, blue].map(channel => channel.toString(HEX_RADIX).padStart(HEX_DIGITS, "0")).join("")}`
    ])
  );
}

// The table: by property its MDN page, its keywords' descriptions and the ones that have an anchor on a page, plus
// the global keywords, the named colours and their page.
function cssKeywordTable() {
  const { properties } = cssDataSchema.parse(readJson("@vscode/web-custom-data/data/browsers.css-data.json"));
  const syntaxes = syntaxesSchema.parse(readJson("mdn-data/css/syntaxes.json"));
  const mdn = mdnPropertiesSchema.parse(readJson("mdn-data/css/properties.json"));
  const mdnValues = mdnValuesSchema.parse(JSON.parse(readFileSync(MDN_VALUES, "utf8")));
  const names = new Set([
    ...properties.map(({ name }) => name),
    ...Object.keys(mdn).filter(name => KEYWORD.test(name))
  ]);
  const entries = [...names]
    .map(name => {
      const known = properties.find(property => property.name === name);
      const described = Object.fromEntries(
        (known?.values ?? [])
          .filter(value => KEYWORD.test(value.name))
          .map(value => [value.name, value.description ?? ""])
      );
      const listed = syntaxKeywords({
        syntax: mdn[name]?.syntax ?? "",
        syntaxes
      });
      const keywords = [...new Set([...listed, ...Object.keys(described)])];
      const summary = known?.description ?? "";
      const anchors: Record<string, string> = {};
      const values = Object.fromEntries(
        keywords.map(keyword => {
          const found = mdnDescription({
            property: name,
            keyword,
            mdnValues
          });
          if (found !== undefined) {
            anchors[keyword] = found.page === name ? "" : found.page;
          }

          const isUnworded =
            found === undefined &&
            roleOf({
              property: name,
              keyword
            }) === undefined;
          const similar = isUnworded
            ? similarDescription({
                property: name,
                keyword,
                mdnValues,
                syntaxOf: other => mdn[other]?.syntax ?? ""
              })
            : undefined;
          const description =
            usable(described[keyword]) ||
            usable(found?.description) ||
            usable(similar?.description) ||
            derivedDescription({
              property: name,
              keyword,
              summary,
              siblings: keywords.filter(other => other !== keyword)
            });
          return [keyword, description];
        })
      );
      return [
        name,
        {
          url: known?.references[0]?.url ?? `${MDN_CSS}${name}`,
          values,
          ...(Object.keys(anchors).length > 0 ? { anchors } : {})
        }
      ] as const;
    })
    .filter(([, { values }]) => Object.keys(values).length > 0)
    .toSorted(([left], [right]) => left.localeCompare(right));
  const hexes = colorHexes();
  const colors = alternatives(syntaxes["named-color"]?.syntax);
  const system = alternatives(syntaxes["system-color"]?.syntax);
  return {
    properties: Object.fromEntries(entries),
    globals: Object.fromEntries(
      Object.entries(GLOBAL_KEYWORDS).map(([name, description]) => [
        name,
        {
          description,
          url: `${MDN_CSS}${name}`
        }
      ])
    ),
    colors: {
      url: NAMED_COLOR_URL,
      names: colors,
      hex: Object.fromEntries(colors.flatMap(name => (hexes[name] === undefined ? [] : [[name, hexes[name]]]))),
      extras: {
        ...COLOR_EXTRAS,
        ...Object.fromEntries(
          system.map(name => [
            name,
            {
              description: `The system colour ${name}, which follows the user's platform theme.`,
              url: `${MDN_CSS}system-color`
            }
          ])
        )
      }
    }
  };
}

export { cssKeywordTable };

function main() {
  const { values } = parseArgs({
    options: {
      check: {
        type: "boolean",
        default: false
      }
    }
  });
  const text = `${JSON.stringify(cssKeywordTable())}\n`;
  if (!values.check) {
    writeFileSync(OUTPUT, text);
    return;
  }

  let current = "";
  try {
    current = readFileSync(OUTPUT, "utf8");
  } catch {
    current = "";
  }

  if (current !== text) {
    console.error(`${OUTPUT} is out of date: run bun run gen:css-keywords`);
    process.exitCode = 1;
  }
}

if (import.meta.main) {
  main();
}
