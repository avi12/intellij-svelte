package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.structureView.StructureViewBuilder
import com.intellij.ide.structureView.StructureViewModel
import com.intellij.ide.structureView.StructureViewModelBase
import com.intellij.ide.structureView.StructureViewTreeElement
import com.intellij.ide.structureView.TreeBasedStructureViewBuilder
import com.intellij.ide.util.treeView.smartTree.TreeElement
import com.intellij.lang.PsiStructureViewFactory
import com.intellij.navigation.ItemPresentation
import com.intellij.openapi.editor.Editor
import com.intellij.psi.NavigatablePsiElement
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import javax.swing.Icon

/** The structure view of the grammar's `structure` rules; the build writes a subclass per language. */
open class GrammarStructureViewFactory(
  private val grammar: HostGrammar
) : PsiStructureViewFactory,
  HostExtension {
  override fun getStructureViewBuilder(psiFile: PsiFile): StructureViewBuilder? {
    val outline = grammar.tables.outline
    if (outline.structure.isEmpty()) {
      return null
    }
    return object : TreeBasedStructureViewBuilder() {
      override fun createStructureViewModel(editor: Editor?): StructureViewModel =
        StructureViewModelBase(psiFile, editor, GrammarStructureElement(grammar, psiFile))
    }
  }
}

/** Every child, tokens among them, which `PsiElement.children` leaves out. */
private fun childrenOf(element: PsiElement): List<PsiElement> =
  generateSequence(element.firstChild) { it.nextSibling }.toList()

private class GrammarStructureElement(
  private val grammar: HostGrammar,
  private val element: PsiElement
) : StructureViewTreeElement,
  ItemPresentation {
  override fun getValue(): Any = element

  override fun getPresentation(): ItemPresentation = this

  override fun getPresentableText(): String? {
    if (element is PsiFile) {
      return element.name
    }
    val type = element.node.elementType as? GrammarElementType ?: return null
    val outline = grammar.tables.outline
    val named = outline.structure.firstOrNull { it.rule == type.name } ?: return type.name
    return nameChild(named.name)?.text ?: type.name
  }

  override fun getIcon(unused: Boolean): Icon? = null

  /** The listed nodes inside this one that no other listed node holds. */
  override fun getChildren(): Array<TreeElement> {
    val listed =
      grammar.tables.outline.structure
        .map { grammar.nodeType(it.rule) }
        .toSet()
    val found = ArrayList<TreeElement>()
    val open = ArrayDeque(childrenOf(element))
    while (open.isNotEmpty()) {
      val child = open.removeFirst()
      if (child.node.elementType in listed) {
        found += GrammarStructureElement(grammar, child)
      } else {
        childrenOf(child).asReversed().forEach(open::addFirst)
      }
    }
    return found.toTypedArray()
  }

  override fun navigate(requestFocus: Boolean) {
    (element as? NavigatablePsiElement)?.navigate(requestFocus)
  }

  override fun canNavigate(): Boolean = (element as? NavigatablePsiElement)?.canNavigate() == true

  override fun canNavigateToSource(): Boolean = (element as? NavigatablePsiElement)?.canNavigateToSource() == true

  /** The first child of [type], a token or a rule, looked for level by level. */
  private fun nameChild(type: String): PsiElement? {
    val open = ArrayDeque(childrenOf(element))
    while (open.isNotEmpty()) {
      val child = open.removeFirst()
      val found = child.node.elementType as? GrammarElementType
      val isName = found?.name == type && !found.isLiteral
      if (isName) {
        return child
      }
      open.addAll(childrenOf(child))
    }
    return null
  }
}
