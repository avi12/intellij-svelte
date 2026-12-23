package com.avi12.intellijsvelte.language.editing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.WrapStyle
import com.avi12.intellijsvelte.language.grammar.spacesBetween
import com.avi12.intellijsvelte.language.syntax.GrammarElementType
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.formatting.Alignment
import com.intellij.formatting.Block
import com.intellij.formatting.ChildAttributes
import com.intellij.formatting.FormattingContext
import com.intellij.formatting.FormattingModel
import com.intellij.formatting.FormattingModelBuilder
import com.intellij.formatting.FormattingModelProvider
import com.intellij.formatting.Indent
import com.intellij.formatting.Spacing
import com.intellij.formatting.Wrap
import com.intellij.formatting.WrapType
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

/** What the items of a node share: the wrap and the column they line up in, as the grammar's rules say. */
private class ItemLayout(
  val wrap: Wrap?,
  val alignment: Alignment?
) {
  companion object {
    val NONE = ItemLayout(null, null)

    fun of(
      layout: Layout,
      node: ASTNode
    ): ItemLayout {
      val type = (node.elementType as? GrammarElementType)?.takeIf { it.isNode } ?: return NONE
      val format = layout.tables.editing.format ?: return NONE
      val wrap = format.wrap[type.name]?.let { Wrap.createWrap(wrapTypeOf(it), true) }
      val alignment = Alignment.createAlignment().takeIf { type.name in format.align }
      return ItemLayout(wrap, alignment)
    }

    private fun wrapTypeOf(style: WrapStyle): WrapType =
      when (style) {
        WrapStyle.IF_LONG -> WrapType.NORMAL
        WrapStyle.CHOP_DOWN -> WrapType.CHOP_DOWN_IF_LONG
        WrapStyle.ALWAYS -> WrapType.ALWAYS
      }
  }
}

private class GrammarBlock(
  private val layout: Layout,
  node: ASTNode,
  private val ownIndent: Indent,
  items: ItemLayout = ItemLayout.NONE
) : AbstractBlock(node, items.wrap, items.alignment) {
  override fun buildChildren(): List<Block> {
    val isUnformatted = layout.tables.editing.format == null
    if (isUnformatted) {
      return emptyList()
    }
    val parts = partsOf(myNode)
    val isIndenting = isIndented(layout, myNode)
    val items = ItemLayout.of(layout, myNode)
    return parts.mapIndexed { index, part ->
      // The opening and closing literals, such as braces, stay with the node itself
      val isEnd = index == 0 || index == parts.lastIndex
      val isDelimiter = isEnd && (part.elementType as? GrammarElementType)?.isLiteral == true
      // Literals are the delimiters and separators of a list; what is between them is an item
      val isItem = (part.elementType as? GrammarElementType)?.isLiteral != true
      val isContinued = isItem && items.wrap != null && !isIndenting
      val indent = Indent.getContinuationIndent().takeIf { isContinued } ?: indentWhen(isIndenting && !isDelimiter)
      GrammarBlock(layout, part, indent, items.takeIf { isItem } ?: ItemLayout.NONE)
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
) : FormattingModelBuilder,
  HostExtension {
  override fun createModel(formattingContext: FormattingContext): FormattingModel {
    val tables = grammar.tables
    val tokens = tables.tokens.indices.associateBy { grammar.tokenType(tables.tokens[it]) }
    val file = formattingContext.containingFile
    val root = GrammarBlock(Layout(tables, tokens), file.node, Indent.getNoneIndent())
    return FormattingModelProvider.createFormattingModelForPsiFile(file, root, formattingContext.codeStyleSettings)
  }
}
