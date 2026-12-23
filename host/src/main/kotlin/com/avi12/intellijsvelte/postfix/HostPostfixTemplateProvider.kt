package com.avi12.intellijsvelte.postfix

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.codeInsight.template.postfix.templates.PostfixTemplate
import com.intellij.codeInsight.template.postfix.templates.PostfixTemplateProvider
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiFile

/** The templates of every postfix entrypoint; registered once per language the entrypoints name. */
class HostPostfixTemplateProvider :
  PostfixTemplateProvider,
  HostExtension {
  // Read again after `dev` changes the settings, so an edited key or example applies at once
  private val declared: Set<PostfixTemplate> by HostSettings.derived {
    LanguageKind.POSTFIX.providers
      .flatMap { spec ->
        val languages = PostfixDeclaration.languagesOf(spec.settings)
        PostfixDeclaration.parseAll(spec.settings).map { HostPostfixTemplate(spec, it, languages, this) }
      }.toSet()
  }

  override fun getId(): String = "intellij-svelte.postfix"

  override fun getTemplates(): Set<PostfixTemplate> = declared

  override fun isTerminalSymbol(currentChar: Char): Boolean = currentChar == '.'

  override fun preExpand(
    file: PsiFile,
    editor: Editor
  ) = Unit

  override fun afterExpand(
    file: PsiFile,
    editor: Editor
  ) = Unit

  override fun preCheck(
    copyFile: PsiFile,
    realEditor: Editor,
    currentOffset: Int
  ): PsiFile = copyFile
}
