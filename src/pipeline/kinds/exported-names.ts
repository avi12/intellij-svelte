import { readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "svelte/compiler";
import { parseAst } from "vite";
import { z } from "zod";

import { withFilledBlocks } from "#src/vite/svelte/style-blocks.js";

const SVELTE_EXTENSION = ".svelte";
const DEFAULT_EXPORT = "default";
const SCRIPT_LANGUAGES: Readonly<Record<string, "ts" | "js">> = {
  ".ts": "ts",
  ".mts": "ts",
  ".js": "js",
  ".mjs": "js"
};

// The part of an ESTree statement this reads; Svelte's and Rolldown's trees both have it
const nameSchema = z.looseObject({ name: z.string().optional() });
const specifierNameSchema = z.looseObject({
  name: z.string().optional(),
  value: z.unknown()
});

const statementSchema = z.looseObject({
  type: z.string(),
  declaration: z
    .looseObject({
      id: nameSchema.nullish(),
      declarations: z.array(z.looseObject({ id: nameSchema })).optional()
    })
    .nullish()
    .catch(undefined),
  specifiers: z
    .array(z.looseObject({ exported: specifierNameSchema }))
    .default([])
    .catch([])
});

function namesOf(body: readonly unknown[]) {
  return body.flatMap(node => {
    const statement = statementSchema.safeParse(node).data;
    if (statement?.type === "ExportDefaultDeclaration") {
      return [DEFAULT_EXPORT];
    }

    if (statement?.type !== "ExportNamedDeclaration") {
      return [];
    }

    const { declaration, specifiers } = statement;
    return [
      declaration?.id?.name,
      ...(declaration?.declarations ?? []).map(({ id }) => id.name),
      ...specifiers.map(
        ({ exported }) => exported.name ?? (typeof exported.value === "string" ? exported.value : undefined)
      )
    ].filter(name => name !== undefined);
  });
}

/**
 * The names an entrypoint's file exports, read from its source without running it: a `.svelte` file's are its module
 * script's and its component (`default`).
 *
 * @example
 * exportedNames("/p/entrypoints/greet.command.ts"); // Set { "default" }
 * @param file - A `.ts`, `.js` or `.svelte` file.
 * @returns The names; none for a file that cannot be read or parsed, which the bundle then reports.
 */
export function exportedNames(file: string) {
  const extension = path.extname(file);
  try {
    const source = readFileSync(file, "utf8");
    if (extension === SVELTE_EXTENSION) {
      const body = parse(withFilledBlocks(source), { modern: true }).module?.content.body ?? [];
      return new Set([DEFAULT_EXPORT, ...namesOf(body)]);
    }

    return new Set(namesOf(parseAst(source, { lang: SCRIPT_LANGUAGES[extension] ?? "ts" }).body));
  } catch {
    return new Set<string>();
  }
}
