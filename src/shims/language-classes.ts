import { element } from "#src/pipeline/descriptor/xml.js";

import { generatedClass, generatedDoc, kotlinFile, kotlinString } from "./kotlin.ts";
import type { NamedLanguage } from "./names.ts";

// The classes of a language that only carry data: the Language, its file
// type and its commenter, each with the line of plugin.xml that registers it.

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

function renderCommenter({ className, language }: NamedLanguage) {
  const [blockStart, blockEnd] = language.blockComment ?? [];
  function literal(text: string | undefined) {
    return text === undefined ? "null" : kotlinString(text);
  }

  return kotlinFile({
    name: `${className}Commenter`,
    imports: ["com.intellij.lang.Commenter"],
    declaration: [
      ...generatedDoc(`How ${language.id} writes comments.`),
      `class ${className}Commenter : Commenter {`,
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
    kotlin: [renderLanguage(named), renderFileType(named), ...(hasComments ? [renderCommenter(named)] : [])],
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
