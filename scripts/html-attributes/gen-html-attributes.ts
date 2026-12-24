import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";

import { z } from "zod";

import { pageOf as browserPageOf, htmlData, interfaces, isInUse, membersOf } from "#scripts/web-data/browser-data.ts";

import { SENTENCES } from "./sentences.ts";

// Writes the table the host documents every standard HTML attribute and each of its values from, so each row of a
// markup attribute completion has a one-sentence description and a link, whether a plugin suggests it or only the IDE:
//   bun run gen:html-attributes           regenerate
//   bun run gen:html-attributes --check   fail when the file is not what the data gives
// Sources: the browser HTML data of @vscode/web-custom-data (attributes, their descriptions, value sets, MDN pages), and
// for the attributes it does not have yet MDN's browser data (which browsers ship them, and their pages) with a sentence
// of sentences.ts. A bump of @mdn/browser-compat-data brings the new names; the error and a test name those without one.

const OUTPUT = "host/src/main/resources/intellij-svelte/html-attributes.json";
const MDN_ELEMENTS = "https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/";
const MDN_GLOBAL = "https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes";
const MDN_ARIA = "https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/";
const ARIA = "aria-";
/** What the attribute of an event handler starts with. */
const HANDLER = /^on/u;
/** The interfaces whose events an element's handler attribute is for, the most general first. */
const EVENT_OWNERS = [
  "Element",
  "HTMLElement",
  "HTMLMediaElement",
  "HTMLInputElement",
  "HTMLFormElement",
  "Window",
  "Document"
];
const GLOBAL_KEY = "*";
const KEY_SEPARATOR = ":";
// Values of `<input type>` that have an element page of their own (the obsolete ones have none)
const INPUT_TYPE_PAGE_EXCLUDED = new Set(["datetime"]);
const SENTENCE_END = /^(.+?[.!?])(?:\s|$)/su;
const VALUE_BULLET = /^\s*[*-]\s+`([^`]+)`\s*[:-]\s*(.+)$/u;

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

/** The sentence of an attribute the editor's data has none for, and its values when they are a closed list. */
function writtenOn({ tag, attribute }: { tag: string; attribute: string }) {
  const found = SENTENCES[`${tag} ${attribute}`] ?? SENTENCES[attribute] ?? "";
  return typeof found === "string"
    ? {
        text: found,
        values: {}
      }
    : found;
}

/** Every attribute a browser ships and no one is told to stop using, of each element and of every element. */
function shippedAttributes() {
  const owners = [...membersOf(htmlData.elements), [GLOBAL_KEY, htmlData.globalAttributes] as const];
  return owners.flatMap(([tag, owner]) =>
    membersOf(owner)
      // An attribute has only its name; what else an element does is described
      .filter(([, { __compat: compat }]) => isInUse(compat) && compat?.description === undefined)
      .map(([name, { __compat: compat }]) => ({
        tag,
        attribute: name.toLowerCase(),
        page: browserPageOf(compat) ?? browserPageOf(owner.__compat)
      }))
  );
}

/** The attributes the editor's data does not have, each with its sentence; an empty one when there is none. */
function newerAttributes(known: Readonly<Record<string, AttributeRow>>) {
  return shippedAttributes()
    .filter(({ tag, attribute }) => known[`${tag}${KEY_SEPARATOR}${attribute}`] === undefined)
    .map(({ tag, attribute, page }) => {
      const { text, values } = writtenOn({
        tag,
        attribute
      });
      return {
        key: `${tag}${KEY_SEPARATOR}${attribute}`,
        row: {
          description: text,
          url: pageOf({
            tag,
            attribute,
            own: page
          }),
          ...(Object.keys(values).length === 0
            ? {}
            : {
                values: Object.fromEntries(
                  Object.entries(values).map(([value, description]) => [value, { description }])
                )
              })
        } satisfies AttributeRow
      };
    });
}

/** The page of the event a handler attribute is for: `click_event` of Element for onclick. */
function eventPage(attribute: string) {
  if (!HANDLER.test(attribute)) {
    return undefined;
  }

  const event = `${attribute.replace(HANDLER, "")}_event`;
  return EVENT_OWNERS.map(owner => interfaces[owner]?.[event]?.__compat?.mdn_url).find(url => url !== undefined);
}

/** The page of an attribute every element takes, or the list of them when it has none. */
function globalPage(attribute: string) {
  if (attribute === "role") {
    return `${MDN_ARIA}Roles`;
  }

  return attribute.startsWith(ARIA)
    ? `${MDN_ARIA}Attributes/${attribute}`
    : (browserPageOf(htmlData.globalAttributes[attribute]?.__compat) ?? eventPage(attribute) ?? MDN_GLOBAL);
}

function pageOf({ tag, attribute, own }: { tag: string; attribute: string; own: string | undefined }) {
  return own ?? (tag === GLOBAL_KEY ? globalPage(attribute) : `${MDN_ELEMENTS}${tag}#${attribute}`);
}

/**
 * The table, by `element:attribute` (`*:attribute` for every element). It throws with the name of every attribute that
 * nothing describes, as after a bump of a data package.
 */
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
    const description =
      firstSentence(markdown) ||
      described.get(attribute.name) ||
      writtenOn({
        tag,
        attribute: attribute.name
      }).text;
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

  for (const { key, row } of newerAttributes(entries)) {
    if (row.description === "") {
      gaps.push(key);
    } else {
      entries[key] = row;
    }
  }

  if (gaps.length > 0) {
    throw new Error(`No description for ${gaps.join(", ")}: add it to scripts/html-attributes/sentences.ts`);
  }

  return { attributes: entries };
}

/** The table as it is committed, laid out as the formatter lays out JSON. */
export function tableText() {
  return `${JSON.stringify(htmlAttributeTable(), null, "  ")}\n`;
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
  const text = tableText();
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
