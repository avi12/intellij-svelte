import { z } from "zod";

import { grammarSchema } from "#src/grammar/schema.js";

// `languages` in intellij-svelte.config.ts: a language described by data
// alone. `{ id, fileExtensions }` is a whole language; everything else has a
// default or adds a feature.

const pairSchema = z.tuple([z.string().min(1), z.string().min(1)]);
const DEFAULT_BRACE_PAIRS: z.infer<typeof pairSchema>[] = [
  ["(", ")"],
  ["[", "]"],
  ["{", "}"]
];
const DEFAULT_QUOTES = ['"', "'"];

const lspSchema = z
  .strictObject({
    /** A language server on the user's machine: the program to start, found on the PATH or by its full path. */
    command: z.string().min(1).optional(),
    /** A language server the plugin ships: a self-contained script of the project, run with the user's Node. */
    nodeModule: z.string().min(1).optional(),
    /** What the server is started with, like `["--stdio"]`. */
    args: z.array(z.string()).default([]),
    /** The file names the server handles, with `*` and `?`; left out, the language's extensions and names. */
    filePatterns: z.array(z.string().min(1)).min(1).optional()
  })
  .refine(lsp => (lsp.command === undefined) !== (lsp.nodeModule === undefined), {
    error: "a language server is started by either command (already installed) or nodeModule (shipped with the plugin)"
  });

const languageSchema = z
  .strictObject({
    /** The name of the language in the IDE, like `Toy`; file types, comments and servers are registered under it. */
    id: z.string().regex(/^[A-Za-z][\w .+#-]*$/u, "a language id starts with a letter, like Toy or Objective-C"),
    /** What the IDE shows for it; left out, the id. */
    displayName: z.string().min(1).optional(),
    /** The extensions of its files, with or without the dot: `["toy"]`. */
    fileExtensions: z.array(z.string().regex(/^\.?[\w+#-][\w.+#-]*$/u, "an extension is like toy or .toy")).default([]),
    /** Whole file names that are this language, like `Toyfile`. */
    fileNames: z.array(z.string().min(1)).default([]),
    /** An SVG of the project for its files, 16 by 16. */
    icon: z
      .string()
      .regex(/\.svg$/u, "an icon is an .svg file of the project")
      .optional(),
    /** What starts a comment that runs to the end of the line, like `//`. */
    lineComment: z.string().min(1).optional(),
    /** What opens and closes a block comment: `["/*", "*\/"]`. */
    blockComment: pairSchema.optional(),
    /** Pairs the editor matches and closes; left out, round, square and curly brackets. */
    bracePairs: z.array(pairSchema).default(DEFAULT_BRACE_PAIRS),
    /** Quotes the editor closes and treats as strings: a character, or an opening and a closing one. */
    quotePairs: z.array(z.union([z.string().min(1), pairSchema])).default(DEFAULT_QUOTES),
    /**
     * A TextMate grammar for highlighting: a `.tmLanguage.json` or `.tmLanguage` file of the project, or a folder
     * that is a whole bundle. Left out, comments and strings are highlighted from the values above.
     */
    textMateGrammar: z.string().min(1).optional(),
    /**
     * The language's own lexer, parser and syntax tree, from `defineGrammar` of `intellij-svelte/grammar`: it
     * highlights, marks syntax errors, folds and fills the structure view, in place of a TextMate grammar.
     */
    grammar: grammarSchema.optional(),
    /** A language server; it runs where the IDE has the LSP API (the commercial IDEs) and is skipped elsewhere. */
    lsp: lspSchema.optional()
  })
  .refine(language => language.fileExtensions.length + language.fileNames.length > 0, {
    error: 'a language needs files: give fileExtensions (like ["toy"]) or fileNames'
  })
  .refine(language => language.grammar === undefined || language.textMateGrammar === undefined, {
    error: "a language is highlighted by either grammar (parsed by the IDE) or textMateGrammar; remove one"
  });

/** `languages` in the config. */
export const languagesSchema = z.array(languageSchema);

/** One language once checked, with its defaults filled in. */
export type Language = z.infer<typeof languageSchema>;
