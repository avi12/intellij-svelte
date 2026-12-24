import { writeFileSync } from "node:fs";

import { CSS_NAME, propertyNames } from "./grammar/sources.ts";
import { firstSentence, MDN_CSS, plain, readPages } from "./mdn-text.ts";
import { symbolPages } from "./symbols/symbols.ts";

// Reads what MDN says of CSS and writes it down for gen-css-keywords.ts, which works offline: the "Values" section of
// every property page (mdn-values.json), and the first sentence of the page of every function, at-rule, pseudo-class
// and pseudo-element (mdn-names.json):
//   bun run gen:css-keywords:fetch
// Then run bun run gen:css-keywords.

const VALUES = "scripts/css-keywords/mdn-values.json";
const NAMES = "scripts/css-keywords/mdn-names.json";
const INDENT = "  ";

// keyword -> description of the definition lists of a page ("- `name`" then "  - : text"), up to its description.
function parseValues(page: string) {
  const stop = page.search(
    /^## (?:Description|Examples|Accessibility|Specifications|Browser compatibility|See also)/mu
  );
  const lines = (stop < 0 ? page : page.slice(0, stop)).split(/\r?\n/u);
  const found: Record<string, string> = {};
  let names: string[] = [];
  let body: string[] = [];
  function flush() {
    const description = firstSentence(plain(body.join(" ")));
    if (description.length > 0) {
      for (const name of names) {
        found[name] ??= description;
      }
    }

    body = [];
  }

  for (const line of lines) {
    const described = /^\s*- : ?(.*)$/u.exec(line);
    if (described) {
      flush();
      body = [described[1] ?? ""];
      continue;
    }

    const item = /^\s*- (.*)$/u.exec(line);
    if (item) {
      flush();
      const text = item[1] ?? "";
      const inline = /^(.*?)\s:\s(.*)$/u.exec(text);
      const head = inline ? (inline[1] ?? "") : text;
      names = [...head.matchAll(/`([^`]+)`/gu)].map(([, name]) => name ?? "").filter(name => CSS_NAME.test(name));
      const isReference = /\{\{|\[/u.test(head);
      names = isReference ? [] : names;
      body = inline ? [inline[2] ?? ""] : [];
      continue;
    }

    const isBody = body.length > 0 && /^\s+\S/u.test(line) && !/^\s*(?:>|```)/u.test(line);
    if (isBody) {
      body.push(line.trim());
    } else if (line.trim() === "") {
      continue;
    } else {
      flush();
      names = [];
    }
  }

  flush();
  return found;
}

/** The first sentence of a page's text, below the title block and the banners of the compatibility macros. */
function parseSummary(page: string) {
  const [, , text = ""] = page.split(/^---$/mu);
  const paragraph = text
    .split(/\n\s*\n/u)
    .map(part => plain(part))
    .find(part => part !== "" && !/^(?:>|#|```)/u.test(part));
  return paragraph === undefined ? undefined : firstSentence(paragraph);
}

function write({ file, texts }: { file: string; texts: Record<string, unknown> }) {
  writeFileSync(file, `${JSON.stringify(texts, null, INDENT)}\n`);
  console.log(`${file}: ${Object.keys(texts).length} pages`);
}

async function main() {
  write({
    file: VALUES,
    texts: await readPages({
      urls: new Map(propertyNames().map(name => [name, `${MDN_CSS}Reference/Properties/${name}`])),
      read(page) {
        const values = parseValues(page);
        return Object.keys(values).length === 0 ? undefined : values;
      }
    })
  });
  write({
    file: NAMES,
    texts: await readPages({
      urls: symbolPages(),
      read: parseSummary
    })
  });
}

await main();
