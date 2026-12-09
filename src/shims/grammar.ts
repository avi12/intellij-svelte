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

/** The host's `language.*` packages the grammar classes live in. */
const GrammarArea = {
  SYNTAX: "syntax",
  NAMING: "naming",
  EDITING: "editing",
  TEMPLATE: "template"
} as const;

/**
 * Each class a parsed language has: its name's end, the host class it extends and its package, and the point that
 * takes it. Every one is written whatever the grammar describes, so describing more is an edit of data only.
 */
const GRAMMAR_CLASSES = [
  {
    suffix: "ParserDefinition",
    base: "GrammarParserDefinition",
    area: GrammarArea.SYNTAX,
    point: "lang.parserDefinition",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "HighlighterFactory",
    base: "GrammarHighlighterFactory",
    area: GrammarArea.SYNTAX,
    point: "lang.syntaxHighlighterFactory",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "FoldingBuilder",
    base: "GrammarFoldingBuilder",
    area: GrammarArea.SYNTAX,
    point: "lang.foldingBuilder",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "StructureViewFactory",
    base: "GrammarStructureViewFactory",
    area: GrammarArea.SYNTAX,
    point: "lang.psiStructureViewFactory",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "BraceMatcher",
    base: "GrammarBraceMatcher",
    area: GrammarArea.SYNTAX,
    point: "lang.braceMatcher",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "FindUsagesProvider",
    base: "GrammarFindUsagesProvider",
    area: GrammarArea.NAMING,
    point: "lang.findUsagesProvider",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "NamesValidator",
    base: "GrammarNamesValidator",
    area: GrammarArea.NAMING,
    point: "lang.namesValidator",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "RefactoringSupport",
    base: "GrammarRefactoringSupport",
    area: GrammarArea.NAMING,
    point: "lang.refactoringSupport",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "DeclarationIndex",
    base: "GrammarDeclarationIndex",
    area: GrammarArea.NAMING,
    point: "fileBasedIndex",
    keyAttribute: undefined,
    classAttribute: "implementation"
  },
  {
    suffix: "GotoContributor",
    base: "GrammarGotoContributor",
    area: GrammarArea.NAMING,
    point: "gotoSymbolContributor",
    keyAttribute: undefined,
    classAttribute: "implementation"
  },
  {
    suffix: "FileViewProviderFactory",
    base: "GrammarFileViewProviderFactory",
    area: GrammarArea.TEMPLATE,
    point: "lang.fileViewProviderFactory",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "EditorHighlighterProvider",
    base: "GrammarEditorHighlighterProvider",
    area: GrammarArea.TEMPLATE,
    point: "editorHighlighterProvider",
    keyAttribute: "filetype",
    classAttribute: "implementationClass"
  },
  {
    suffix: "FormattingModelBuilder",
    base: "GrammarFormattingModelBuilder",
    area: GrammarArea.EDITING,
    point: "lang.formatter",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "QuoteHandler",
    base: "GrammarQuoteHandler",
    area: GrammarArea.EDITING,
    point: "lang.quoteHandler",
    keyAttribute: "language",
    classAttribute: "implementationClass"
  },
  {
    suffix: "CodeStyleProvider",
    base: "GrammarCodeStyleProvider",
    area: GrammarArea.EDITING,
    point: "langCodeStyleSettingsProvider",
    keyAttribute: undefined,
    classAttribute: "implementation"
  },
  {
    suffix: "ColorSettingsPage",
    base: "GrammarColorSettingsPage",
    area: GrammarArea.EDITING,
    point: "colorSettingsPage",
    keyAttribute: undefined,
    classAttribute: "implementation"
  }
] as const;

function renderClasses({ className, language, slug }: NamedLanguage) {
  const holder = `${className}Grammar`;
  const tables = kotlinString(`${TABLES_FOLDER}/${slug}.json`);
  return kotlinFile({
    name: holder,
    imports: [
      {
        area: GrammarArea.SYNTAX,
        base: "HostGrammar"
      },
      ...GRAMMAR_CLASSES
    ]
      .map(({ area, base }) => hostClass(`language.${area}.${base}`))
      .toSorted(),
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

function registrations({ className, language, slug }: NamedLanguage) {
  return GRAMMAR_CLASSES.flatMap(({ suffix, point, keyAttribute, classAttribute }) =>
    element({
      name: point,
      attributes: {
        ...(keyAttribute === undefined ? {} : { [keyAttribute]: language.id }),
        // An index is built from the tables, so a development run registers it again when they change
        ...(point === "fileBasedIndex" ? { tables: `${TABLES_FOLDER}/${slug}.json` } : {}),
        [classAttribute]: generatedClass(`${className}${suffix}`)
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
