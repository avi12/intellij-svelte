package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.lang.refactoring.RefactoringSupportProvider
import com.intellij.psi.PsiElement

/** Safe Delete and renaming in place, for what a `grammar` language declares. */
open class GrammarRefactoringSupport(
  private val grammar: HostGrammar
) : RefactoringSupportProvider(),
  HostExtension {
  private fun isDeclared(element: PsiElement): Boolean =
    element is GrammarNamedElement && element.language == grammar.language

  override fun isSafeDeleteAvailable(element: PsiElement): Boolean = isDeclared(element)

  override fun isMemberInplaceRenameAvailable(
    element: PsiElement,
    context: PsiElement?
  ): Boolean = isDeclared(element)
}
