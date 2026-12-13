import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";

import { z } from "zod";

// Writes the table the host documents every standard HTML attribute and each of its values from, so each row of a
// markup attribute completion has a one-sentence description and a link, whether a plugin suggests it or only the IDE:
//   bun run gen:html-attributes           regenerate
//   bun run gen:html-attributes --check   fail when the file is not what the data gives
// Source: the browser HTML data of @vscode/web-custom-data (attributes, their descriptions, value sets, MDN pages).

const OUTPUT = "host/src/main/resources/intellij-svelte/html-attributes.json";
const MDN_ELEMENTS = "https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/";
const MDN_GLOBAL = "https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes/";
const GLOBAL_KEY = "*";
const KEY_SEPARATOR = ":";
// Values of `<input type>` that have an element page of their own (the obsolete ones have none)
const INPUT_TYPE_PAGE_EXCLUDED = new Set(["datetime"]);
const SENTENCE_END = /^(.+?[.!?])(?:\s|$)/su;
const VALUE_BULLET = /^\s*[*-]\s+`([^`]+)`\s*[:-]\s*(.+)$/u;

// Attributes the browser data gives no description anywhere, one sentence each from the HTML specification
const SUPPLEMENT: Record<string, string> = {
  role: "Sets the ARIA role of the element, which tells assistive technology what it is.",
  onformchange: "Obsolete event handler attribute for a change in any control of the form.",
  onforminput: "Obsolete event handler attribute for input in any control of the form.",
  onmousewheel: "Obsolete event handler attribute for the mouse wheel turning over the element.",
  scoped: "Obsolete flag that limited a style element's rules to its parent element.",
  onpagehide: "Event handler attribute run when the user navigates away from the page.",
  onpageshow: "Event handler attribute run when the page becomes visible, including from the history cache.",
  seamless: "Obsolete flag that made an iframe render as part of its parent document.",
  poster: "The URL of an image shown until the video plays or the user seeks.",
  mediagroup: "Obsolete name that linked media elements to play in sync.",
  coords: "The coordinates of the area's shape, in the unit the shape needs.",
  shape: "The shape of the clickable area: rect, circle, poly or default.",
  span: "The number of columns the element spans.",
  colspan: "The number of columns the cell spans.",
  rowspan: "The number of rows the cell spans.",
  headers: "The ids of the header cells that apply to this cell.",
  scope: "Which cells the header cell applies to: row, col, rowgroup or colgroup.",
  sorted: "Marks the direction a column is sorted in.",
  checked: "Whether the checkbox or radio button is selected by default.",
  dirname: "The name of the form field that sends the text direction of this control.",
  list: "The id of a datalist that offers suggested values for this input.",
  pattern: "A regular expression the value must match to be valid.",
  step: "The granularity the value must follow, such as the step between allowed numbers."
};

const require = createRequire(import.meta.url);
// The data gives a description as a string or as a markdown object
const textSchema = z.union([z.string(), z.object({ value: z.string() }).transform(({ value }) => value)]);
const attributeSchema = z.object({
  name: z.string(),
  description: textSchema.optional(),
  valueSet: z.string().optional(),
  references: z.array(z.object({ url: z.string() })).default([])
});
const htmlDataSchema = z.object({
  tags: z.array(
    z.object({
      name: z.string(),
      references: z.array(z.object({ url: z.string() })).default([]),
      attributes: z.array(attributeSchema).default([])
    })
  ),
  globalAttributes: z.array(attributeSchema),
  valueSets: z.array(
    z.object({
      name: z.string(),
      values: z.array(
        z.object({
          name: z.string(),
          description: textSchema.optional()
        })
      )
    })
  )
});

/** One attribute of one element (or of every element), with its values. */
export interface AttributeRow {
  description: string;
  url: string;
  values?: Record<
    string,
    {
      description: string;
      url?: string;
    }
  >;
}

// Shorter than this, a description is a tag such as "(HTML5)", not a sentence
const MIN_SENTENCE_LENGTH = 16;

/** The text when it reads as a sentence; a bare tag or parenthetical counts as no description. */
function sentenceOrNothing(text: string | undefined) {
  const trimmed = text?.trim() ?? "";
  const isParenthetical = trimmed.startsWith("(") && trimmed.endsWith(")");
  const isSentence = trimmed.length >= MIN_SENTENCE_LENGTH && !isParenthetical;
  return isSentence ? trimmed : undefined;
}

/** Plain text of a markdown description: links and emphasis lose their markup, one line. */
function plain(markdown: string) {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
    .replace(/\*\*([^*]+)\*\*/gu, "$1")
    .replace(/`/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/** The first sentence of a description, without the lead-in of a list ("Possible values are:"). */
function firstSentence(markdown: string) {
  const text = plain(markdown.split(/\n\s*\n/u)[0] ?? "");
  const sentence = SENTENCE_END.exec(text)?.[1] ?? text;
  return sentence.replace(/[:;]$/u, ".");
}

// What the attribute's own text says of one value: the bullet that names it
function bulletOf({ markdown, value }: { markdown: string; value: string }) {
  for (const line of markdown.split("\n")) {
    const match = VALUE_BULLET.exec(line);
    if (match?.[1] === value) {
      return firstSentence(match[2] ?? "");
    }
  }

  return undefined;
}

function pageOf({ tag, attribute, own }: { tag: string; attribute: string; own: string | undefined }) {
  if (own !== undefined) {
    return own;
  }

  return tag === GLOBAL_KEY ? `${MDN_GLOBAL}${attribute}` : `${MDN_ELEMENTS}${tag}#${attribute}`;
}

export function htmlAttributeTable() {
  const data = htmlDataSchema.parse(
    JSON.parse(readFileSync(require.resolve("@vscode/web-custom-data/data/browsers.html-data.json"), "utf8"))
  );
  const sets = new Map(data.valueSets.map(set => [set.name, set.values]));
  const entries: Record<string, AttributeRow> = {};
  // What another element's attribute of the same name says, for an attribute the data leaves without a description
  const described = new Map<string, string>();
  for (const attribute of [...data.globalAttributes, ...data.tags.flatMap(tag => tag.attributes)]) {
    const sentence = firstSentence(attribute.description ?? "");
    const isFirstDescription = sentence !== "" && !described.has(attribute.name);
    if (isFirstDescription) {
      described.set(attribute.name, sentence);
    }
  }

  const gaps: string[] = [];
  function add({ tag, attribute }: { tag: string; attribute: z.infer<typeof attributeSchema> }) {
    const markdown = attribute.description ?? "";
    const url = pageOf({
      tag,
      attribute: attribute.name,
      own: attribute.references[0]?.url
    });
    const description = firstSentence(markdown) || described.get(attribute.name) || SUPPLEMENT[attribute.name] || "";
    const isUndescribed = description === "";
    if (isUndescribed) {
      gaps.push(`${tag}${KEY_SEPARATOR}${attribute.name}`);
      return;
    }

    const values = Object.fromEntries(
      (sets.get(attribute.valueSet ?? "") ?? []).map(value => {
        const own = value.description === undefined ? undefined : firstSentence(value.description);
        const text =
          sentenceOrNothing(own) ??
          sentenceOrNothing(
            bulletOf({
              markdown,
              value: value.name
            })
          ) ??
          `The value ${value.name} of the ${attribute.name} attribute. ${description}`;
        const isInputType = tag === "input" && attribute.name === "type" && !INPUT_TYPE_PAGE_EXCLUDED.has(value.name);
        return [
          value.name,
          isInputType
            ? {
                description: text,
                url: `${MDN_ELEMENTS}input/${value.name}`
              }
            : { description: text }
        ];
      })
    );
    entries[`${tag}${KEY_SEPARATOR}${attribute.name}`] = {
      description,
      url,
      ...(Object.keys(values).length === 0 ? {} : { values })
    };
  }
  for (const attribute of data.globalAttributes) {
    add({
      tag: GLOBAL_KEY,
      attribute
    });
  }

  for (const tag of data.tags) {
    for (const attribute of tag.attributes) {
      add({
        tag: tag.name,
        attribute
      });
    }
  }

  if (gaps.length > 0) {
    throw new Error(`No description for ${gaps.join(", ")}: add it to SUPPLEMENT`);
  }

  return { attributes: entries };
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
  const text = `${JSON.stringify(htmlAttributeTable())}\n`;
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
    console.error(`${OUTPUT} is out of date: run bun run gen:html-attributes`);
    process.exitCode = 1;
  }
}

if (import.meta.main) {
  main();
}
