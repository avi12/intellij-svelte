import { element } from "#src/pipeline/descriptor/xml.js";

import { generatedClass, generatedDoc, HOST_EXTENSION, kotlinFile, kotlinString } from "./kotlin.ts";
import type { NamedLanguage } from "./names.ts";

// The classes of a language that only carry data: the Language, its file type, its commenter and its live template
// context, each with the line of plugin.xml that registers it.

/** Where a language's icon goes in the plugin's resources. */
export function iconResource({ slug }: NamedLanguage) {
  return `icons/languages/${slug}.svg`;
}

function renderLanguage({ className, language, displayName }: NamedLanguage) {
  return kotlinFile({
    name: `${className}Language`,
    imports: ["com.intellij.lang.Language"],
    declaration: [
      ...generatedDoc(`The language ${language.id}.`),
      `internal object ${className}Language : Language(${kotlinString(language.id)}) {`,
      `  override fun getDisplayName(): String = ${kotlinString(displayName)}`,
      "}"
    ]
  });
}

/** The class of a language's file type: one of its own when it parses, so a development run registers it anew. */
function fileTypeName({ className, language }: NamedLanguage) {
  return language.grammar === undefined ? `${className}FileType` : `${className}ParsedFileType`;
}

function renderFileType(named: NamedLanguage) {
  const { className, language, displayName, extensions } = named;
  const hasIcon = language.icon !== undefined;
  const iconPath = kotlinString(`/${iconResource(named)}`);
  const isTextMate = language.grammar === undefined;
  const typeName = fileTypeName(named);
  return kotlinFile({
    name: typeName,
    imports: [
      "com.intellij.openapi.fileTypes.LanguageFileType",
      ...(isTextMate ? ["org.jetbrains.plugins.textmate.TextMateBackedFileType"] : []),
      "javax.swing.Icon",
      ...(hasIcon ? ["com.intellij.openapi.util.IconLoader"] : [])
    ],
    declaration: [
      ...generatedDoc(
        `The files of ${language.id}, highlighted by its ${isTextMate ? "TextMate grammar" : "own lexer"}.`
      ),
      `object ${typeName} : LanguageFileType(${className}Language)${isTextMate ? ", TextMateBackedFileType" : ""} {`,
      `  override fun getName(): String = ${kotlinString(language.id)}`,
      "",
      `  override fun getDescription(): String = ${kotlinString(displayName)}`,
      "",
      `  override fun getDefaultExtension(): String = ${kotlinString(extensions[0] ?? "")}`,
      "",
      hasIcon
        ? `  override fun getIcon(): Icon = IconLoader.getIcon(${iconPath}, ${typeName}::class.java)`
        : "  override fun getIcon(): Icon? = null",
      "}"
    ]
  });
}

/**
 * The id a live template names to apply in a language's files: `<option name="TOY" value="true"/>` in the
 * template's `<context>`, the language's id in upper case with every other sign an underscore.
 *
 * @example
 *   templateContextId({ language: { id: "Toy-Lang" } }); // "TOY_LANG"
 *
 * @param named - The language.
 * @returns The context's id.
 */
export function templateContextId({ language }: Pick<NamedLanguage, "language">) {
  return language.id.toUpperCase().replaceAll(/[^A-Z0-9]+/gu, "_");
}

function renderTemplateContext(named: NamedLanguage) {
  const { className, language, displayName } = named;
  return kotlinFile({
    name: `${className}TemplateContextType`,
    imports: [
      HOST_EXTENSION,
      "com.intellij.codeInsight.template.TemplateActionContext",
      "com.intellij.codeInsight.template.TemplateContextType"
    ],
    declaration: [
      ...generatedDoc(
        `Where a live template whose context names ${templateContextId(named)} applies: files of ${language.id}.`
      ),
      `internal class ${className}TemplateContextType :`,
      `  TemplateContextType(${kotlinString(displayName)}),`,
      "  HostExtension {",
      "  override fun isInContext(templateActionContext: TemplateActionContext): Boolean =",
      `    templateActionContext.file.originalFile.fileType == ${fileTypeName(named)}`,
      "}"
    ]
  });
}

function renderCommenter({ className, language }: NamedLanguage) {
  const [blockStart, blockEnd] = language.blockComment ?? [];
  function literal(text: string | undefined) {
    return text === undefined ? "null" : kotlinString(text);
  }

  return kotlinFile({
    name: `${className}Commenter`,
    imports: [HOST_EXTENSION, "com.intellij.lang.Commenter"],
    declaration: [
      ...generatedDoc(`How ${language.id} writes comments.`),
      `internal class ${className}Commenter :`,
      "  Commenter,",
      "  HostExtension {",
      `  override fun getLineCommentPrefix(): String? = ${literal(language.lineComment)}`,
      "",
      `  override fun getBlockCommentPrefix(): String? = ${literal(blockStart)}`,
      "",
      `  override fun getBlockCommentSuffix(): String? = ${literal(blockEnd)}`,
      "",
      "  override fun getCommentedBlockCommentPrefix(): String? = null",
      "",
      "  override fun getCommentedBlockCommentSuffix(): String? = null",
      "}"
    ]
  });
}

/**
 * The data-only classes of one language and their registrations.
 *
 * @param named - The language with its derived names.
 * @returns The Kotlin files, and the children of `<extensions defaultExtensionNs="com.intellij">` that name them.
 */
export function renderLanguageClasses(named: NamedLanguage) {
  const { className, language, extensions } = named;
  const hasComments = language.lineComment !== undefined || language.blockComment !== undefined;
  return {
    kotlin: [
      renderLanguage(named),
      renderFileType(named),
      renderTemplateContext(named),
      ...(hasComments ? [renderCommenter(named)] : [])
    ],
    extensions: [
      ...element({
        name: "fileType",
        attributes: {
          name: language.id,
          implementationClass: generatedClass(fileTypeName(named)),
          fieldName: "INSTANCE",
          language: language.id,
          extensions: extensions.length === 0 ? undefined : extensions.join(";"),
          fileNames: language.fileNames.length === 0 ? undefined : language.fileNames.join(";")
        }
      }),
      ...element({
        name: "liveTemplateContext",
        attributes: {
          contextId: templateContextId(named),
          implementation: generatedClass(`${className}TemplateContextType`)
        }
      }),
      ...(hasComments
        ? element({
            name: "lang.commenter",
            attributes: {
              language: language.id,
              implementationClass: generatedClass(`${className}Commenter`)
            }
          })
        : [])
    ]
  };
}
