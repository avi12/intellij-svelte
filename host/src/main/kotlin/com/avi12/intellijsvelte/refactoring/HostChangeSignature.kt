package com.avi12.intellijsvelte.refactoring

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.refactoring.changeSignature.ChangeSignatureHandler

/** Change Signature (Ctrl+F6) in the files a refactoring entrypoint with `changeSignature` covers. */
internal class HostChangeSignature :
  ChangeSignatureHandler,
  HostExtension {
  override fun findTargetMember(element: PsiElement): PsiElement? {
    val file = element.containingFile?.virtualFile ?: return null
    return element.takeIf { refactoringFor(element.project, file, RefactoringAction.CHANGE_SIGNATURE) != null }
  }

  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?,
    dataContext: DataContext?
  ) {
    editor?.let { refactor(project, it, RefactoringAction.CHANGE_SIGNATURE) }
  }

  override fun invoke(
    project: Project,
    elements: Array<out PsiElement>,
    dataContext: DataContext?
  ) = Unit

  override fun getTargetNotFoundMessage(): String = "Change Signature is not available here"
}
