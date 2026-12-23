import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";

import { generatedClass, generatedDoc, HOST_EXTENSION, kotlinFile, kotlinList, kotlinString } from "./kotlin.ts";
import type { NamedLanguage } from "./names.ts";

// Every language is highlighted by the IDE's bundled TextMate plugin, from a
// bundle in the VS Code layout the build puts beside the plugin's jars: the
// grammar (the author's, or one made from the comment and quote values) and
// a language-configuration.json, from which the TextMate plugin also takes
// commenting, brace matching and the closing of brackets and quotes.

/** The id of the bundled plugin the generated classes need. */
export const TEXTMATE_PLUGIN = "org.jetbrains.plugins.textmate";

const BUNDLES_FOLDER = "textmate";
const PROVIDER = "LanguageBundleProvider";
const CONFIGURATION_FILE = "language-configuration.json";
const SYNTAXES = "syntaxes";
const PLIST_SCOPE = /<key>scopeName<\/key>\s*<string>([^<]+)<\/string>/u;
const grammarSchema = z.object({ scopeName: z.string().min(1) });

function json(value: unknown) {
  return `${JSON.stringify(value, undefined, 2)}\n`;
}

function escapeRegex(text: string) {
  return text.replaceAll(/[.*+?^${}()|[\]\\/-]/gu, String.raw`\$&`);
}

function quotePairs({ language }: NamedLanguage) {
  return language.quotePairs.map(quote => (typeof quote === "string" ? ([quote, quote] as const) : quote));
}

/** A grammar for a language that brings none: its comments and its quoted strings. */
function synthesizeGrammar(named: NamedLanguage) {
  const { language, slug, displayName } = named;
  const [blockStart, blockEnd] = language.blockComment ?? [];
  return {
    name: displayName,
    scopeName: `source.${slug}`,
    patterns: [
      ...(language.lineComment === undefined
        ? []
        : [
            {
              name: `comment.line.${slug}`,
              match: `${escapeRegex(language.lineComment)}.*$`
            }
          ]),
      ...(blockStart === undefined || blockEnd === undefined
        ? []
        : [
            {
              name: `comment.block.${slug}`,
              begin: escapeRegex(blockStart),
              end: escapeRegex(blockEnd)
            }
          ]),
      ...quotePairs(named).map(([open, close]) => ({
        name: `string.quoted.${slug}`,
        begin: escapeRegex(open),
        end: escapeRegex(close),
        patterns: [
          {
            name: `constant.character.escape.${slug}`,
            match: String.raw`\\.`
          }
        ]
      }))
    ]
  };
}

function languageConfiguration(named: NamedLanguage) {
  const { language } = named;
  const pairs = [...language.bracePairs, ...quotePairs(named)];
  return {
    comments: {
      ...(language.lineComment !== undefined && {
        lineComment: language.lineComment
      }),
      ...(language.blockComment !== undefined && {
        blockComment: language.blockComment
      })
    },
    brackets: language.bracePairs,
    autoClosingPairs: pairs.map(([open, close]) => ({
      open,
      close
    })),
    surroundingPairs: pairs
  };
}

function readScopeName({ file, key }: { file: string; key: string }) {
  const text = readFileSync(file, "utf8");
  const scopeName = file.endsWith(".json")
    ? grammarSchema.safeParse(JSON.parse(text)).data?.scopeName
    : PLIST_SCOPE.exec(text)?.[1];
  if (scopeName === undefined) {
    throw new Error(`${key}: ${file} has no scopeName; a TextMate grammar names its scope, like "source.toy"`);
  }

  return scopeName;
}

/**
 * Plans the TextMate bundle of one language.
 *
 * @param options - The language with its names, the project folder its grammar path is relative to, and the config
 *   key to name in an error.
 * @returns The files of the bundle, beside the plugin's jars; throws when the grammar is missing or names no scope.
 */
export function planTextMateBundle({ named, root, key }: { named: NamedLanguage; root: string; key: string }) {
  const { language, slug, displayName, extensions } = named;
  const folder = `${HostPlace.APP}/${BUNDLES_FOLDER}/${slug}`;
  const grammar = language.textMateGrammar === undefined ? undefined : path.resolve(root, language.textMateGrammar);
  const grammarKey = `${key}.textMateGrammar`;
  if (grammar !== undefined && !existsSync(grammar)) {
    throw new Error(
      `${grammarKey}: ${grammar} does not exist; give a .tmLanguage.json file or a bundle folder of the project`
    );
  }

  if (grammar !== undefined && statSync(grammar).isDirectory()) {
    // A whole bundle is the author's to describe: it is shipped as it is.
    const bundle: PlannedFile[] = [
      {
        from: grammar,
        to: folder
      }
    ];
    return bundle;
  }

  const grammarFile = grammar === undefined ? `${slug}.tmLanguage.json` : path.basename(grammar);
  const scopeName =
    grammar === undefined
      ? synthesizeGrammar(named).scopeName
      : readScopeName({
          file: grammar,
          key: grammarKey
        });
  const files: PlannedFile[] = [
    {
      to: `${folder}/package.json`,
      text: json({
        name: slug,
        displayName,
        version: "1.0.0",
        contributes: {
          languages: [
            {
              id: slug,
              aliases: [displayName],
              extensions: extensions.map(extension => `.${extension}`),
              filenames: language.fileNames,
              configuration: `./${CONFIGURATION_FILE}`
            }
          ],
          grammars: [
            {
              language: slug,
              scopeName,
              path: `./${SYNTAXES}/${grammarFile}`
            }
          ]
        }
      })
    },
    {
      to: `${folder}/${CONFIGURATION_FILE}`,
      text: json(languageConfiguration(named))
    },
    grammar === undefined
      ? {
          to: `${folder}/${SYNTAXES}/${grammarFile}`,
          text: json(synthesizeGrammar(named))
        }
      : {
          to: `${folder}/${SYNTAXES}/${grammarFile}`,
          from: grammar
        }
  ];
  return files;
}

/**
 * The class that tells the TextMate plugin where the bundles are, and its registration.
 *
 * @param languages - Every language of the plugin.
 * @returns The Kotlin file and the child of `<extensions defaultExtensionNs="com.intellij">` that names it.
 */
export function renderBundleProvider(languages: readonly NamedLanguage[]) {
  return {
    kotlin: kotlinFile({
      name: PROVIDER,
      imports: [
        HOST_EXTENSION,
        hostClass("process.appPath"),
        "org.jetbrains.plugins.textmate.api.TextMateBundleProvider",
        "org.jetbrains.plugins.textmate.api.TextMateBundleProvider.PluginBundle"
      ],
      declaration: [
        ...generatedDoc(
          "Where the TextMate bundles of this plugin's languages are: in its app folder, beside its jars."
        ),
        `internal class ${PROVIDER} :`,
        "  TextMateBundleProvider,",
        "  HostExtension {",
        "  override fun getBundles(): List<PluginBundle> {",
        `    val folder = appPath()?.resolve(${kotlinString(BUNDLES_FOLDER)}) ?: return emptyList()`,
        // Written inside the method, so a hot swap of this class takes a language added or removed
        `    val names: List<String> = ${kotlinList(languages.map(({ slug }) => slug))}`,
        "    return names.map { name -> PluginBundle(name, folder.resolve(name)) }",
        "  }",
        "}"
      ]
    }),
    extensions: element({
      name: "textmate.bundleProvider",
      attributes: {
        implementation: generatedClass(PROVIDER)
      }
    })
  };
}

/** The folder of the host project the bundles go to, cleared before each build so a removed language leaves nothing. */
export const TEXTMATE_FOLDER = `${HostPlace.APP}/${BUNDLES_FOLDER}`;
