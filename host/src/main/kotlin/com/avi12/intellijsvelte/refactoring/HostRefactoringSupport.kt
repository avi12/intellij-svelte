package com.avi12.intellijsvelte.refactoring

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.naming.GrammarNamedElement
import com.intellij.lang.refactoring.RefactoringSupportProvider
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.refactoring.RefactoringActionHandler
import com.intellij.refactoring.changeSignature.ChangeSignatureHandler

private class HostExtraction(
  private val action: RefactoringAction
) : RefactoringActionHandler,
  HostExtension {
  override fun invoke(
    project: Project,
    editor: Editor?,
    file: PsiFile?,
    dataContext: DataContext?
  ) {
    editor?.let { refactor(project, it, action) }
  }

  /** An extraction is of an editor's selection; the Project view's has nothing to extract. */
  override fun invoke(
    project: Project,
    elements: Array<out PsiElement>,
    dataContext: DataContext?
  ) = Unit
}

/**
 * The extractions of the files a refactoring entrypoint covers. It accepts no other file, so the language's own support
 * stays; a `grammar` declaration keeps its Safe Delete and in-place rename.
 */
class HostRefactoringSupport :
  RefactoringSupportProvider(),
  HostExtension {
  override fun isAvailable(context: PsiElement): Boolean {
    val file = context.containingFile ?: return false
    return LanguageKind.REFACTORING.covering(context.project, file.coveredPath).isNotEmpty()
  }

  override fun isSafeDeleteAvailable(element: PsiElement): Boolean = element is GrammarNamedElement

  override fun isMemberInplaceRenameAvailable(
    element: PsiElement,
    context: PsiElement?
  ): Boolean = element is GrammarNamedElement

  override fun getChangeSignatureHandler(): ChangeSignatureHandler = HostChangeSignature()

  override fun getIntroduceVariableHandler(): RefactoringActionHandler =
    HostExtraction(RefactoringAction.EXTRACT_VARIABLE)

  override fun getExtractMethodHandler(): RefactoringActionHandler = HostExtraction(RefactoringAction.EXTRACT_METHOD)

  override fun getIntroduceConstantHandler(): RefactoringActionHandler =
    HostExtraction(RefactoringAction.INTRODUCE_CONSTANT)
}
