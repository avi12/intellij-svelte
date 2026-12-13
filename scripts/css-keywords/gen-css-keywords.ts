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
const KEYWORD = /^-?[a-z][a-z0-9-]*$/u;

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

function readJson(id: string) {
  return JSON.parse(readFileSync(require.resolve(id), "utf8"));
}

// The table: by property its MDN page and its keywords' descriptions, plus the named colours and their page.
function cssKeywordTable() {
  const { properties } = cssDataSchema.parse(readJson("@vscode/web-custom-data/data/browsers.css-data.json"));
  const syntaxes = syntaxesSchema.parse(readJson("mdn-data/css/syntaxes.json"));
  const entries = properties
    .map(({ name, values, references }) => {
      const keywords = values.filter(value => KEYWORD.test(value.name));
      const described = Object.fromEntries(keywords.map(value => [value.name, value.description ?? ""]));
      return [
        name,
        {
          url: references[0]?.url ?? `${MDN_CSS}${name}`,
          values: described
        }
      ] as const;
    })
    .filter(([, { values }]) => Object.keys(values).length > 0)
    .toSorted(([left], [right]) => left.localeCompare(right));
  const colors = (syntaxes["named-color"]?.syntax ?? "")
    .split("|")
    .map(each => each.trim())
    .filter(each => KEYWORD.test(each));
  return {
    properties: Object.fromEntries(entries),
    colors: {
      url: NAMED_COLOR_URL,
      names: colors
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
