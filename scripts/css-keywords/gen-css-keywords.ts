import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";

import { z } from "zod";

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
// What a keyword means whatever property it is in: the last words for one neither source describes
const KEYWORD_ROLES: Record<string, string> = {
  none: "No value: {property} has no effect.",
  auto: "The browser works out the {property} value itself.",
  normal: "The default {property} behaviour, with no adjustment.",
  inherit: "Takes the {property} of the parent element.",
  round: "Rounded: the shape is curved with a circular arc.",
  scoop: "Scooped: the corner is cut inward with a concave arc.",
  bevel: "Bevelled: the corner is cut off by a straight diagonal line.",
  notch: "Notched: the corner is cut inward with a square step.",
  square: "Square: the corner stays a right angle.",
  squircle: "Squircle: a smooth curve between a rounded and a square corner.",
  center: "Centred along the axis {property} works on.",
  left: "The left side.",
  right: "The right side.",
  top: "The top side.",
  bottom: "The bottom side.",
  start: "The start of the axis, which follows the writing direction.",
  end: "The end of the axis, which follows the writing direction.",
  medium: "A medium size, the browser's middle step.",
  thin: "A thin line, the browser's smallest step.",
  thick: "A thick line, the browser's largest step.",
  repeat: "The image is tiled to fill the area, repeating along both axes.",
  "repeat-x": "The image is tiled along the horizontal axis only.",
  "repeat-y": "The image is tiled along the vertical axis only.",
  "no-repeat": "The image is drawn once and not tiled.",
  cover: "Scales the image to cover the whole area, cropping what overflows.",
  contain: "Scales the image as large as it can be while still fitting inside the area.",
  "padding-box": "The area out to the outer edge of the padding.",
  "border-box": "The area out to the outer edge of the border.",
  "content-box": "The area of the content only, inside the padding.",
  padding: "The padding area.",
  border: "The border area.",
  minmax: "A size range: at least the first value, at most the second.",
  "fit-content": "Fits the content, but never past the available space.",
  first: "The first one.",
  last: "The last one.",
  entry: "The entry transition of the element.",
  exit: "The exit transition of the element.",
  "entry-crossing": "The point where the element crosses the edge on entry.",
  "exit-crossing": "The point where the element crosses the edge on exit.",
  hidden: "Hidden: nothing is shown, and borders that meet it are hidden too.",
  dotted: "A series of round dots.",
  dashed: "A series of short dashes.",
  solid: "A single, solid line.",
  double: "Two solid lines with a gap between them.",
  groove: "A carved line that looks pressed into the page.",
  ridge: "A raised line that looks pulled out of the page.",
  inset: "The box looks embedded in the page.",
  outset: "The box looks raised out of the page.",
  "auto-fill": "Fills the row with as many tracks as fit, keeping empty ones.",
  "auto-fit": "Fills the row with as many tracks as fit, then collapses the empty ones.",
  mandatory: "The scroll container must always rest on a snap position.",
  proximity: "The scroll container may rest on a snap position when it ends near one.",
  collapse: "Neighbouring borders merge into one.",
  separate: "Each cell keeps its own border.",
  space: "The image is tiled without clipping, with the spare room spread between the tiles.",
  element: "The appearance of an element the browser knows by its own type.",
  button: "Looks like a button.",
  checkbox: "Looks like a checkbox.",
  listbox: "Looks like a list box.",
  menulist: "Looks like a drop-down menu.",
  radio: "Looks like a radio button.",
  searchfield: "Looks like a search field.",
  block: "The block axis, the one blocks stack along.",
  discard: "Discards the content.",
  add: "Adds the value to the one under it.",
  x: "The horizontal axis.",
  y: "The vertical axis.",
  snapInterval: "Snaps at a fixed interval.",
  snapList: "Snaps at the listed positions.",
  "avoid-region": "Avoids a break inside the region."
};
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

  return undefined;
}

// What MDN says of the keyword in the property that shares the most words with this one (justify-items takes
// justify-content's words), or nothing when no property sharing a word says it.
function similarDescription({
  property,
  keyword,
  mdnValues
}: {
  property: string;
  keyword: string;
  mdnValues: Record<string, Record<string, string>>;
}) {
  const words = new Set(property.replace(VENDOR_PREFIX, "").split("-"));
  function shared(name: string) {
    return name.split("-").filter(word => words.has(word)).length;
  }

  const best = Object.keys(mdnValues)
    .filter(name => mdnValues[name]?.[keyword] !== undefined && shared(name) > 0)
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
function derivedDescription({ property, keyword, summary }: { property: string; keyword: string; summary: string }) {
  const global = Object.entries(GLOBAL_KEYWORDS).find(([name]) => name === keyword)?.[1];
  if (global !== undefined) {
    return global;
  }

  const role = KEYWORD_ROLES[keyword];
  if (role !== undefined) {
    return role.replaceAll("{property}", property);
  }

  const isWidget = APPEARANCE_PROPERTY.test(property);
  if (isWidget) {
    return `Draws the element as the platform's ${keyword.replace(VENDOR_PREFIX, "").replaceAll("-", " ")} widget.`;
  }

  const about = summary.replace(/.$/u, "");
  return about === ""
    ? `Sets ${property} to ${keyword}.`
    : `Sets ${property} to ${keyword}. ${property}: ${about.charAt(0).toLowerCase()}${about.slice(1)}.`;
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

          const isUnworded = found === undefined && !(keyword in KEYWORD_ROLES);
          const similar = isUnworded
            ? similarDescription({
                property: name,
                keyword,
                mdnValues
              })
            : undefined;
          const description =
            (described[keyword] ?? "") ||
            found?.description ||
            similar?.description ||
            derivedDescription({
              property: name,
              keyword,
              summary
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
