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
  transparent: "A fully transparent colour.",
  currentColor: "The value of the element's color property, so the colour follows the text."
};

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

// The table: by property its MDN page and its keywords' descriptions, plus the named colours and their page.
function cssKeywordTable() {
  const { properties } = cssDataSchema.parse(readJson("@vscode/web-custom-data/data/browsers.css-data.json"));
  const syntaxes = syntaxesSchema.parse(readJson("mdn-data/css/syntaxes.json"));
  const mdn = mdnPropertiesSchema.parse(readJson("mdn-data/css/properties.json"));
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
      const values = {
        ...Object.fromEntries(listed.map(keyword => [keyword, ""])),
        ...described
      };
      return [
        name,
        {
          url: known?.references[0]?.url ?? `${MDN_CSS}${name}`,
          values
        }
      ] as const;
    })
    .filter(([, { values }]) => Object.keys(values).length > 0)
    .toSorted(([left], [right]) => left.localeCompare(right));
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
      extras: {
        ...Object.fromEntries(
          Object.entries(COLOR_EXTRAS).map(([name, description]) => [
            name,
            {
              description,
              url: `${MDN_CSS}color_value`
            }
          ])
        ),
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
