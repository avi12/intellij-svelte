package com.avi12.intellijsvelte.language.template

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.lang.Language
import com.intellij.lang.LanguageParserDefinitions
import com.intellij.openapi.fileTypes.PlainTextLanguage
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.FileViewProvider
import com.intellij.psi.FileViewProviderFactory
import com.intellij.psi.MultiplePsiFilesPerDocumentFileViewProvider
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiManager
import com.intellij.psi.SingleRootFileViewProvider
import com.intellij.psi.impl.source.PsiFileImpl
import com.intellij.psi.templateLanguages.TemplateLanguageFileViewProvider

/** The other language a grammar's `template` names; plain text when the IDE has none by that id. */
internal fun dataLanguageOf(id: String): Language = Language.findLanguageByID(id) ?: PlainTextLanguage.INSTANCE

/** A template file as two trees over one text: the grammar's own, and the other language's of its content tokens. */
private class GrammarTemplateViewProvider(
  private val grammar: HostGrammar,
  manager: PsiManager,
  file: VirtualFile,
  isEventSystemEnabled: Boolean,
  private val dataLanguage: Language
) : MultiplePsiFilesPerDocumentFileViewProvider(manager, file, isEventSystemEnabled),
  TemplateLanguageFileViewProvider {
  override fun getBaseLanguage(): Language = grammar.language

  override fun getTemplateDataLanguage(): Language = dataLanguage

  override fun getLanguages(): Set<Language> = setOf(grammar.language, dataLanguage)

  override fun cloneInner(copy: VirtualFile): MultiplePsiFilesPerDocumentFileViewProvider =
    GrammarTemplateViewProvider(grammar, manager, copy, false, dataLanguage)

  override fun createFile(language: Language): PsiFile? {
    val definition = LanguageParserDefinitions.INSTANCE.forLanguage(language) ?: return null
    val isData = language == dataLanguage
    val isBase = language == grammar.language
    val isUnknown = !isData && !isBase
    if (isUnknown) {
      return null
    }
    val file = definition.createFile(this)
    val tables = grammar.tables
    val template = tables.editing.template
    val isTemplateData = isData && template != null
    if (isTemplateData) {
      val content = grammar.tokenType(tables.tokens[template.content])
      (file as? PsiFileImpl)?.contentElementType = grammar.templateDataType(dataLanguage, content)
    }
    return file
  }
}

/**
 * Every parsed language's view provider: a plain one, or two trees for a grammar with `template`. The build writes a
 * subclass per language.
 */
open class GrammarFileViewProviderFactory(
  private val grammar: HostGrammar
) : FileViewProviderFactory,
  HostExtension {
  override fun createFileViewProvider(
    file: VirtualFile,
    language: Language?,
    manager: PsiManager,
    eventSystemEnabled: Boolean
  ): FileViewProvider {
    val template =
      grammar.tables.editing.template
        ?: return SingleRootFileViewProvider(manager, file, eventSystemEnabled)
    val data = dataLanguageOf(template.language)
    return GrammarTemplateViewProvider(grammar, manager, file, eventSystemEnabled, data)
  }
}
