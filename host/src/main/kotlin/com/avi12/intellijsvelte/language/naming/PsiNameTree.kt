package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.NameTree
import com.avi12.intellijsvelte.language.syntax.GrammarElementType
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile

/** The PSI of a grammar's file as names are looked up in it. */
internal object PsiNameTree : NameTree<PsiElement> {
  override fun parentOf(node: PsiElement): PsiElement? = node.takeUnless { it is PsiFile }?.parent

  // Every child, tokens among them, which `PsiElement.children` leaves out
  override fun childrenOf(node: PsiElement): List<PsiElement> =
    generateSequence(node.firstChild) { it.nextSibling }.toList()

  override fun ruleOf(node: PsiElement): String? = (node.node?.elementType as? GrammarElementType)?.name

  override fun nameOf(node: PsiElement): String? = (node as? GrammarNamedElement)?.name

  override fun startOf(node: PsiElement): Int = node.textRange.startOffset
}
