import { readFileSync } from "node:fs";
import path from "node:path";

import MagicString from "magic-string";
import { parseSync } from "oxc-parser";
import { parse as parseSvelte } from "svelte/compiler";

import { type AstNode, isAstNode, nodeField } from "#migrate/core/ast.js";
import { Scan } from "#migrate/core/scan.js";

const SVELTE_EXTENSION = ".svelte";

/** The source files the codemod reads, by extension */
export const SOURCE_EXTENSIONS = [".ts", ".mts", ".cts", ".js", ".mjs", SVELTE_EXTENSION] as const;

/** One script of a source file: a whole `.ts` file, or a `<script>` of a `.svelte` file */
export interface Script {
  readonly program: AstNode;
  /** A Svelte `<script module>` */
  readonly isModule: boolean;
}

/** A source file being migrated: its text, its pending edits and what its scripts hold */
export interface Unit {
  readonly file: string;
  readonly text: string;
  readonly magic: MagicString;
  readonly isSvelte: boolean;
  readonly scripts: readonly Script[];
  /** Every script and the Svelte template, in one scan */
  readonly scan: Scan;
}

/** Hides everything outside a range, keeping line breaks, so offsets in the parsed range stay those of the file */
function maskOutside({ text, start, end }: { text: string; start: number; end: number }) {
  function blank(part: string) {
    return part.replaceAll(/[^\r\n]/gu, " ");
  }
  return blank(text.slice(0, start)) + text.slice(start, end) + blank(text.slice(end));
}

/** Parses TypeScript with oxc; throws with the first error */
function parseScript({ file, text }: { file: string; text: string }) {
  const result = parseSync(`${file}.ts`, text, {
    lang: "ts",
    sourceType: "module"
  });
  const [error] = result.errors;
  if (error) {
    throw new Error(error.message);
  }

  const { program } = result;
  if (!isAstNode(program)) {
    throw new Error("oxc returned no program");
  }

  return program;
}

/** The `<script>` blocks of a Svelte file, parsed in file offsets, and its template */
function parseSvelteFile({ file, text }: { file: string; text: string }) {
  const root = parseSvelte(text, {
    modern: true,
    filename: file
  });
  const scripts: Script[] = [];
  for (const block of [root.module, root.instance]) {
    if (!isAstNode(block)) {
      continue;
    }

    const content = nodeField({
      node: block,
      field: "content"
    });
    if (!content) {
      continue;
    }

    const masked = maskOutside({
      text,
      start: content.start,
      end: content.end
    });
    scripts.push({
      program: parseScript({
        file,
        text: masked
      }),
      isModule: block === root.module
    });
  }
  const template: readonly unknown[] = root.fragment.nodes;
  return {
    scripts,
    template: template.filter(node => isAstNode(node))
  };
}

/**
 * Reads and parses a `.ts` or `.svelte` file into a unit the passes edit
 * @example
 * const unit = loadUnit("/app/entrypoints/greet.action.ts");
 * console.log(unit.scan.nodes.length);
 */
export function loadUnit(file: string) {
  const text = readFileSync(file, "utf8");
  const isSvelte = path.extname(file) === SVELTE_EXTENSION;
  const parsed = isSvelte
    ? parseSvelteFile({
        file,
        text
      })
    : {
        scripts: [
          {
            program: parseScript({
              file,
              text
            }),
            isModule: false
          }
        ],
        template: []
      };
  const scan = new Scan();
  for (const { program } of parsed.scripts) {
    scan.walk(program);
  }
  for (const node of parsed.template) {
    scan.walk(node);
  }
  const unit: Unit = {
    file,
    text,
    magic: new MagicString(text),
    isSvelte,
    scripts: parsed.scripts,
    scan
  };
  return unit;
}

/**
 * The 1-based line of an offset
 * @example
 * const line = lineOf({ text: "a\nb", offset: 2 });
 * console.log(line); // 2
 */
export function lineOf({ text, offset }: { text: string; offset: number }) {
  let line = 1;
  for (let i = 0; i < offset; i++) {
    if (text[i] === "\n") {
      line++;
    }
  }
  return line;
}
