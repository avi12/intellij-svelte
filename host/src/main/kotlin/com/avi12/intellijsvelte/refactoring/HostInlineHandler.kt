package com.avi12.intellijsvelte.refactoring

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lang.Language
import com.intellij.lang.refactoring.InlineActionHandler
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement

/** Inline in the files a refactoring entrypoint with `inline` covers. */
class HostInlineHandler :
  InlineActionHandler(),
  HostExtension {
  override fun isEnabledForLanguage(language: Language): Boolean = language.id in refactoringLanguages()

  override fun canInlineElement(element: PsiElement): Boolean {
    val file = element.containingFile?.virtualFile ?: return false
    return refactoringFor(element.project, file, RefactoringAction.INLINE) != null
  }

  override fun inlineElement(
    project: Project,
    editor: Editor?,
    element: PsiElement
  ) {
    editor?.let { refactor(project, it, RefactoringAction.INLINE) }
  }
}
