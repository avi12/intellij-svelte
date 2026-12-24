import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { z } from "zod";

import { cssData, membersOf } from "#scripts/web-data/browser-data.ts";

// The packages the CSS tables are generated from, each an exact dev dependency read as far as it is used: VS Code's
// CSS data (texts, value lists), mdn-data (grammars, the ones of old and vendor names too), the CSS index of the
// standards (@webref/css: grammars and definitions) and MDN's browser data (what browsers ship, and the pages).

const require = createRequire(import.meta.url);

function readJson(id: string) {
  const parsed: unknown = JSON.parse(readFileSync(require.resolve(id), "utf8"));
  return parsed;
}

const describedSchema = z.object({
  name: z.string(),
  description: z.string().default(""),
  references: z.array(z.object({ url: z.string() })).default([])
});
const editorDataSchema = z.object({
  properties: z.array(describedSchema.extend({ values: z.array(describedSchema).default([]) })),
  atDirectives: z.array(describedSchema),
  pseudoClasses: z.array(describedSchema),
  pseudoElements: z.array(describedSchema)
});
const mdnSyntaxesSchema = z.record(z.string(), z.object({ syntax: z.string() }));
const definitionSchema = z.object({
  name: z.string(),
  href: z.string().default(""),
  prose: z.string().default(""),
  syntax: z.string().default("")
});
const standardsSchema = z.object({
  properties: z.array(definitionSchema),
  types: z.array(definitionSchema),
  functions: z.array(definitionSchema),
  atrules: z.array(definitionSchema),
  selectors: z.array(definitionSchema)
});

function byName<Item extends { name: string }>(items: readonly Item[]) {
  return new Map(items.map(item => [item.name, item]));
}

/** VS Code's CSS data. */
export const editorData = editorDataSchema.parse(readJson("@vscode/web-custom-data/data/browsers.css-data.json"));
/** The grammar of each named syntax and property in mdn-data. */
export const mdnSyntaxes = mdnSyntaxesSchema.parse(readJson("mdn-data/css/syntaxes.json"));
export const mdnProperties = mdnSyntaxesSchema.parse(readJson("mdn-data/css/properties.json"));
/** The definitions of the standards. */
export const standards = standardsSchema.parse(readJson("@webref/css/css.json"));
export const standardProperties = byName(standards.properties);
export const standardTypes = byName(standards.types);
export const editorProperties = byName(editorData.properties);
/** What browsers do with each property and each of its values. */
export const browserProperties = new Map(membersOf(cssData.properties));

/** A name of CSS as an author writes it: a keyword, a property. */
export const CSS_NAME = /^-?[a-z][a-z0-9-]*$/iu;

/** Every property an editor or a browser has. */
export function propertyNames() {
  const names = new Set([...editorProperties.keys(), ...Object.keys(mdnProperties), ...browserProperties.keys()]);
  return [...names].filter(name => CSS_NAME.test(name)).toSorted((left, right) => left.localeCompare(right));
}
