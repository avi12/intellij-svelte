package com.avi12.intellijsvelte.language.editing

import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.spacesBetween
import com.avi12.intellijsvelte.language.syntax.GrammarElementType
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.formatting.Block
import com.intellij.formatting.ChildAttributes
import com.intellij.formatting.FormattingContext
import com.intellij.formatting.FormattingModel
import com.intellij.formatting.FormattingModelBuilder
import com.intellij.formatting.FormattingModelProvider
import com.intellij.formatting.Indent
import com.intellij.formatting.Spacing
import com.intellij.lang.ASTNode
import com.intellij.psi.TokenType
import com.intellij.psi.formatter.common.AbstractBlock
import com.intellij.psi.tree.IElementType

/** What a block needs of the grammar, read once per run of the formatter. */
private class Layout(
  val tables: GrammarTables,
  val tokens: Map<IElementType, Int>
)

private fun partsOf(node: ASTNode): List<ASTNode> =
  node.getChildren(null).filter { it.elementType != TokenType.WHITE_SPACE && it.textLength > 0 }

private fun isIndented(
  layout: Layout,
  node: ASTNode
): Boolean {
  val type = node.elementType as? GrammarElementType ?: return false
  val format = layout.tables.editing.format ?: return false
  val isListed = type.name in format.indent
  return type.isNode && isListed
}

/** The token at one end of a node. */
private fun edgeToken(
  layout: Layout,
  node: ASTNode,
  step: (ASTNode) -> ASTNode?
): Int? = layout.tokens[generateSequence(node, step).last().elementType]

private fun indentWhen(isIndented: Boolean): Indent {
  if (isIndented) {
    return Indent.getNormalIndent()
  }
  return Indent.getNoneIndent()
}

private class GrammarBlock(
  private val layout: Layout,
  node: ASTNode,
  private val ownIndent: Indent
) : AbstractBlock(node, null, null) {
  override fun buildChildren(): List<Block> {
    val isUnformatted = layout.tables.editing.format == null
    if (isUnformatted) {
      return emptyList()
    }
    val parts = partsOf(myNode)
    val isIndenting = isIndented(layout, myNode)
    return parts.mapIndexed { index, part ->
      // The opening and closing literals, such as braces, stay with the node itself
      val isEnd = index == 0 || index == parts.lastIndex
      val isDelimiter = isEnd && (part.elementType as? GrammarElementType)?.isLiteral == true
      GrammarBlock(layout, part, indentWhen(isIndenting && !isDelimiter))
    }
  }

  override fun getIndent(): Indent = ownIndent

  override fun isLeaf(): Boolean = layout.tables.editing.format == null || myNode.firstChildNode == null

  override fun getSpacing(
    child1: Block?,
    child2: Block
  ): Spacing? {
    val format = layout.tables.editing.format ?: return null
    val before = (child1 as? GrammarBlock)?.myNode ?: return null
    val after = (child2 as? GrammarBlock)?.myNode ?: return null
    val left = edgeToken(layout, before) { it.lastChildNode } ?: return null
    val right = edgeToken(layout, after) { it.firstChildNode } ?: return null
    val spaces = spacesBetween(format, left, right) ?: return null
    return Spacing.createSpacing(spaces, spaces, 0, true, 1)
  }

  override fun getChildAttributes(newChildIndex: Int): ChildAttributes =
    ChildAttributes(indentWhen(isIndented(layout, myNode)), null)
}

/** Reformat Code and Enter by the grammar's `format`; the build writes a subclass per language. */
open class GrammarFormattingModelBuilder(
  private val grammar: HostGrammar
) : FormattingModelBuilder {
  override fun createModel(formattingContext: FormattingContext): FormattingModel {
    val tables = grammar.tables
    val tokens = tables.tokens.indices.associateBy { grammar.tokenType(tables.tokens[it]) }
    val file = formattingContext.containingFile
    val root = GrammarBlock(Layout(tables, tokens), file.node, Indent.getNoneIndent())
    return FormattingModelProvider.createFormattingModelForPsiFile(file, root, formattingContext.codeStyleSettings)
  }
}
