import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

// Reads the "Values" section of every CSS property page of mdn/content and writes what it says of each keyword to
// scripts/css-keywords/mdn-values.json, which gen-css-keywords.ts reads offline:
//   bun run gen:css-keywords:fetch
// Run it again to pick up newer MDN text, then run bun run gen:css-keywords.

const RAW = "https://raw.githubusercontent.com/mdn/content/main/files/en-us/web/css/reference/properties";
const OUTPUT = "scripts/css-keywords/mdn-values.json";
const CONCURRENCY = 16;
const MAX_LENGTH = 220;
const KEYWORD = /^-?[a-z][a-z0-9-]*$/iu;

const require = createRequire(import.meta.url);

// A sentence of markdown as plain text: macros, links and emphasis removed.
function plain(markdown: string) {
  return markdown
    .replace(
      /\{\{\s*(?:css(?:xref|ref)|htmlelement|cssxref|domxref|glossary|htmlattrxref)\(\s*"([^"]*)"(?:\s*,\s*"([^"]*)")?[^}]*\}\}/giu,
      (_, name, label) =>
        String(label ?? name)
          .replace(/&lt;/gu, "<")
          .replace(/&gt;/gu, ">")
    )
    .replace(/\{\{[^}]*\}\}/gu, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replace(/[`*_]/gu, "")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/\s+/gu, " ")
    .trim();
}

// The first sentence, cut at the end of a sentence that is not an abbreviation, capped in length.
function firstSentence(text: string) {
  const match = /^(.+?[.!?])(?:\s+[A-Z<]|$)/u.exec(text);
  const sentence = match?.[1] ?? text;
  if (sentence.length <= MAX_LENGTH) {
    return sentence;
  }

  return `${sentence.slice(0, MAX_LENGTH).replace(/\s+\S*$/u, "")}…`;
}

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
      names = [...head.matchAll(/`([^`]+)`/gu)].map(([, name]) => name ?? "").filter(name => KEYWORD.test(name));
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

async function main() {
  const mdn: Record<string, unknown> = require("mdn-data/css/properties.json");
  const names = Object.keys(mdn).filter(name => KEYWORD.test(name));
  const result: Record<string, Record<string, string>> = {};
  const queue = [...names];
  async function worker() {
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      const response = await fetch(`${RAW}/${name}/index.md`);
      if (!response.ok) {
        continue;
      }

      const values = parseValues(await response.text());
      if (Object.keys(values).length > 0) {
        result[name] = values;
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const sorted = Object.fromEntries(Object.entries(result).toSorted(([left], [right]) => left.localeCompare(right)));
  writeFileSync(OUTPUT, `${JSON.stringify(sorted, null, 1)}\n`);
  console.log(`${Object.keys(sorted).length} properties of ${names.length}`);
}

await main();
