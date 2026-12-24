import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { cssData, membersOf, pageOf } from "#scripts/web-data/browser-data.ts";
import { SymbolKind } from "#src/language/documentation/symbol-kind.js";

import { describeKeyword } from "./describe.ts";
import { keywordsOf } from "./grammar/keywords.ts";
import { CSS_NAME, mdnSyntaxes, propertyNames } from "./grammar/sources.ts";
import { MDN_CSS } from "./mdn-text.ts";
import { NAMED_COLORS } from "./named-colors.ts";
import { propertyPage } from "./pages.ts";
import { describedSymbols } from "./symbols/symbols.ts";
import { cssUnits, undescribedUnits } from "./symbols/units.ts";

// Writes the table the host documents every CSS keyword value from, so each row of a CSS value completion has a page
// with a link, whether a plugin suggests it or only the IDE does, and the pages of CSS functions, at-rules,
// pseudo-classes, pseudo-elements and units:
//   bun run gen:css-keywords           regenerate
//   bun run gen:css-keywords --check   fail when the file is not what the data gives
// Sources: the packages of grammar/sources.ts and what gen:css-keywords:fetch wrote down of MDN's text. A bump of a
// package brings the new names; what no source words is named by the error, and gets a sentence in roles/ or symbols/.

const OUTPUT = "host/src/main/resources/intellij-svelte/css-keywords.json";
const NAMED_COLOR_URL = `${MDN_CSS}named-color`;
const GLOBAL_KEYWORDS: Readonly<Record<string, string>> = {
  inherit: "Takes the value its parent element has.",
  initial: "Takes the property's initial value, the one the CSS specification names for it.",
  unset: "Acts as inherit for a property that inherits, and as initial for one that does not.",
  revert: "Rolls the property back to the value the previous cascade origin gives it.",
  "revert-layer": "Rolls the property back to the value the previous cascade layer gives it.",
  "revert-rule": "Rolls the property back to the value it has without the rule this is written in."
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

/** A sentence and the page it links to. */
interface Page {
  description: string;
  url: string;
}

// The keywords of a plain `a | b | c` syntax.
function alternatives(syntax: string | undefined) {
  return (syntax ?? "")
    .split("|")
    .map(each => each.trim())
    .filter(each => CSS_NAME.test(each));
}

/** What the data has a name of and nothing words, each as `kind: name`. */
export function undescribed() {
  const keywords = propertyNames().flatMap(property =>
    valueKeywords(property)
      .filter(
        keyword =>
          describeKeyword({
            property,
            keyword
          }) === undefined
      )
      .map(keyword => `${property}: ${keyword}`)
  );
  const symbols = describedSymbols()
    .filter(({ description, url }) => description === "" || url === "")
    .map(({ kind, name }) => `${kind}: ${name}`);
  const globals = membersOf(cssData.types["global_keywords"])
    .filter(([name]) => GLOBAL_KEYWORDS[name] === undefined)
    .map(([name]) => `global keyword: ${name}`);
  return [...keywords, ...symbols, ...globals, ...undescribedUnits().map(name => `${SymbolKind.CSS_UNIT}: ${name}`)];
}

/** The keywords of a property, without the ones every property takes. */
function valueKeywords(property: string) {
  return [...keywordsOf(property).keys()].filter(keyword => GLOBAL_KEYWORDS[keyword] === undefined);
}

/** A property's page and its keywords, each with its sentence and, when MDN has one, the page its anchor is on. */
function propertyEntry(property: string) {
  const values: Record<string, string> = {};
  const anchors: Record<string, string> = {};
  for (const keyword of valueKeywords(property)) {
    const text = describeKeyword({
      property,
      keyword
    });
    values[keyword] = text?.description ?? "";

    if (text?.page !== undefined) {
      anchors[keyword] = text.page === property ? "" : text.page;
    }
  }

  return {
    url: propertyPage(property),
    values,
    ...(Object.keys(anchors).length > 0 ? { anchors } : {})
  };
}

/** The pages of the names that are no property and no keyword, by the kind `symbolAt` gives them and by name. */
function namePages() {
  const kinds: Record<string, Record<string, Page>> = {};
  const units = cssUnits().map(unit => ({
    kind: SymbolKind.CSS_UNIT,
    ...unit
  }));
  for (const { kind, name, description, url } of [...describedSymbols(), ...units]) {
    const pages = (kinds[kind] ??= {});
    pages[name] = {
      description,
      url
    };
  }

  return kinds;
}

/**
 * The table: by property its MDN page, its keywords' descriptions and the ones that have an anchor on a page; the
 * global keywords; the named colours and their page; and the pages of functions, at-rules, pseudos and units.
 */
export function cssKeywordTable() {
  const gaps = undescribed();
  if (gaps.length > 0) {
    throw new Error(`No description of ${gaps.join(", ")}: add it to scripts/css-keywords/roles/ or symbols/`);
  }

  const properties = propertyNames()
    .map(name => [name, propertyEntry(name)] as const)
    .filter(([, { values }]) => Object.keys(values).length > 0);
  const colors = alternatives(mdnSyntaxes["named-color"]?.syntax);
  const system = alternatives(mdnSyntaxes["system-color"]?.syntax);
  const globals = cssData.types["global_keywords"];
  return {
    properties: Object.fromEntries(properties),
    globals: Object.fromEntries(
      Object.entries(GLOBAL_KEYWORDS).map(([name, description]) => [
        name,
        {
          description,
          url: pageOf(globals?.[name]?.__compat) ?? `${MDN_CSS}${name}`
        }
      ])
    ),
    colors: {
      url: NAMED_COLOR_URL,
      names: colors,
      hex: Object.fromEntries(
        colors.flatMap(name => (NAMED_COLORS[name] === undefined ? [] : [[name, NAMED_COLORS[name]]]))
      ),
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
    },
    names: namePages()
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
