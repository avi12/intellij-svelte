package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.NamedRule
import com.avi12.intellijsvelte.language.syntax.GrammarElementType
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.extapi.psi.ASTWrapperPsiElement
import com.intellij.lang.ASTNode
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiNameIdentifierOwner
import com.intellij.psi.PsiReference
import com.intellij.psi.impl.source.tree.LeafElement
import com.intellij.psi.search.LocalSearchScope
import com.intellij.psi.search.SearchScope
import com.intellij.util.IncorrectOperationException

/** The first token child of [node] that [rules] says is its name. */
private fun nameLeaf(
  node: ASTNode,
  rules: List<NamedRule>
): ASTNode? {
  val rule = (node.elementType as? GrammarElementType)?.name ?: return null
  val token = rules.firstOrNull { it.rule == rule }?.name ?: return null
  return node.getChildren(null).firstOrNull {
    val type = it.elementType as? GrammarElementType
    type != null && !type.isNode && !type.isLiteral && type.name == token
  }
}

private fun rename(
  leaf: ASTNode?,
  name: String
) {
  val found = leaf as? LeafElement ?: throw IncorrectOperationException("There is no name here to change")
  found.replaceWithText(name)
}

/** A node of a rule in `declarations`. */
internal class GrammarNamedElement(
  private val grammar: HostGrammar,
  node: ASTNode
) : ASTWrapperPsiElement(node),
  PsiNameIdentifierOwner {
  override fun getNameIdentifier(): PsiElement? = nameLeaf(node, grammar.tables.naming.declarations)?.psi

  override fun getName(): String? = nameIdentifier?.text

  override fun setName(name: String): PsiElement {
    rename(nameIdentifier?.node, name)
    return this
  }

  override fun getTextOffset(): Int = nameIdentifier?.textRange?.startOffset ?: super.getTextOffset()

  // A name other files cannot see is searched for in its own file only
  override fun getUseScope(): SearchScope {
    val rule = (node.elementType as? GrammarElementType)?.name
    val isShared = parent is PsiFile && rule in grammar.tables.naming.exports
    if (isShared) {
      return super.getUseScope()
    }
    return LocalSearchScope(containingFile)
  }
}

/** A node of a rule in `references`. */
internal class GrammarReferenceElement(
  private val grammar: HostGrammar,
  node: ASTNode
) : ASTWrapperPsiElement(node) {
  private val leaf: ASTNode? get() = nameLeaf(node, grammar.tables.naming.references)

  override fun getReference(): PsiReference? {
    val name = leaf ?: return null
    val range = name.textRange.shiftLeft(textRange.startOffset)
    return GrammarReference(grammar, this, range)
  }

  fun rename(name: String) = rename(leaf, name)
}

/** The PSI of a node: named when its rule declares, referring when its rule uses a name. */
internal fun createGrammarElement(
  grammar: HostGrammar,
  node: ASTNode
): PsiElement {
  val rule = (node.elementType as? GrammarElementType)?.name
  val naming = grammar.tables.naming
  return when {
    naming.declarations.any { it.rule == rule } -> GrammarNamedElement(grammar, node)
    naming.references.any { it.rule == rule } -> GrammarReferenceElement(grammar, node)
    else -> ASTWrapperPsiElement(node)
  }
}
