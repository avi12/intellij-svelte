import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import { compileGrammar } from "#src/toolchain/grammar.js";

import { generatedClass, generatedDoc, kotlinFile, kotlinString } from "./kotlin.ts";
import type { NamedLanguage } from "./names.ts";

// A language with a `grammar` is lexed and parsed by the host from the tables the toolchain compiles. The tables
// are a resource and the classes only name them, so a development run applies an edit of the grammar as data: the
// classes change only when a language gains or loses its grammar.

const TABLES_FOLDER = "grammars";

/** The folder of the host project the tables go to, cleared before each build so a removed grammar leaves nothing. */
export const GRAMMAR_FOLDER = `${HostPlace.RESOURCES}/${TABLES_FOLDER}`;

/** Each class a parsed language has: its name's end, the host class it extends, and the point that takes it. */
const GRAMMAR_CLASSES = [
  {
    suffix: "ParserDefinition",
    base: "GrammarParserDefinition",
    point: "lang.parserDefinition",
    keyAttribute: "language"
  },
  {
    suffix: "HighlighterFactory",
    base: "GrammarHighlighterFactory",
    point: "lang.syntaxHighlighterFactory",
    keyAttribute: "language"
  },
  {
    suffix: "FoldingBuilder",
    base: "GrammarFoldingBuilder",
    point: "lang.foldingBuilder",
    keyAttribute: "language"
  },
  {
    suffix: "StructureViewFactory",
    base: "GrammarStructureViewFactory",
    point: "lang.psiStructureViewFactory",
    keyAttribute: "language"
  },
  {
    suffix: "BraceMatcher",
    base: "GrammarBraceMatcher",
    point: "lang.braceMatcher",
    keyAttribute: "language"
  }
] as const;

function renderClasses({ className, language, slug }: NamedLanguage) {
  const holder = `${className}Grammar`;
  const tables = kotlinString(`${TABLES_FOLDER}/${slug}.json`);
  return kotlinFile({
    name: holder,
    imports: ["HostGrammar", ...GRAMMAR_CLASSES.map(({ base }) => base)].map(name =>
      hostClass(`language.syntax.${name}`)
    ),
    declaration: [
      ...generatedDoc(`The compiled grammar of ${language.id}.`),
      `internal object ${holder} : HostGrammar(${className}Language, ${tables})`,
      ...GRAMMAR_CLASSES.flatMap(({ suffix, base }) => [
        "",
        ...generatedDoc(`The ${base} of ${language.id}.`),
        `class ${className}${suffix} : ${base}(${holder})`
      ])
    ]
  });
}

function registrations({ className, language }: NamedLanguage) {
  return GRAMMAR_CLASSES.flatMap(({ suffix, point, keyAttribute }) =>
    element({
      name: point,
      attributes: {
        [keyAttribute]: language.id,
        implementationClass: generatedClass(`${className}${suffix}`)
      }
    })
  );
}

/**
 * Plans the languages that have a `grammar`: their tables, the classes that read them and their registrations.
 *
 * @param languages - Every language of the plugin.
 * @returns The Kotlin files, the tables, and the children of `<extensions defaultExtensionNs="com.intellij">`.
 * @throws {Error} Naming the language, and the rule or token, of a grammar that cannot be compiled.
 * @example
 *   const { kotlin, files, extensions } = planGrammars(nameLanguages(languages));
 */
export function planGrammars(languages: readonly NamedLanguage[]) {
  const parsed = languages.flatMap(named => {
    const { grammar } = named.language;
    return grammar === undefined
      ? []
      : [
          {
            named,
            grammar
          }
        ];
  });
  const files: PlannedFile[] = parsed.map(({ named, grammar }) => ({
    to: `${GRAMMAR_FOLDER}/${named.slug}.json`,
    text: compileGrammar({
      key: `languages ("${named.language.id}").grammar`,
      grammar,
      bracePairs: named.language.bracePairs
    })
  }));
  return {
    kotlin: parsed.map(({ named }) => renderClasses(named)),
    files,
    extensions: parsed.flatMap(({ named }) => registrations(named))
  };
}
