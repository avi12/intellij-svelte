package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lang.ASTNode
import com.intellij.lang.folding.FoldingBuilder
import com.intellij.lang.folding.FoldingDescriptor
import com.intellij.openapi.editor.Document

/** The nodes of the grammar's `folds` that span lines; the build writes a subclass per language. */
open class GrammarFoldingBuilder(
  private val grammar: HostGrammar
) : FoldingBuilder,
  HostExtension {
  override fun buildFoldRegions(
    node: ASTNode,
    document: Document
  ): Array<FoldingDescriptor> {
    val folds =
      grammar.tables.outline.folds
        .map(grammar::nodeType)
        .toSet()
    val found = ArrayList<FoldingDescriptor>()
    // Without recursion: a long chain of operators makes the tree very deep
    val open = ArrayDeque(listOf(node))
    while (open.isNotEmpty()) {
      val current = open.removeLast()
      val range = current.textRange
      val isSpanningLines =
        !range.isEmpty && document.getLineNumber(range.startOffset) < document.getLineNumber(range.endOffset)
      if (!isSpanningLines) {
        continue
      }
      if (current.elementType in folds) {
        found += FoldingDescriptor(current, range)
      }
      open.addAll(generateSequence(current.firstChildNode) { it.treeNext })
    }
    return found.toTypedArray()
  }

  override fun getPlaceholderText(node: ASTNode): String {
    val text = node.chars
    if (text.endsWith("}")) {
      val opening = text.indexOf('{')
      val head = text.substring(0, maxOf(opening, 0)).substringBefore('\n')
      return "$head{...}"
    }
    return text.toString().substringBefore('\n') + "..."
  }

  override fun isCollapsedByDefault(node: ASTNode): Boolean = false
}
