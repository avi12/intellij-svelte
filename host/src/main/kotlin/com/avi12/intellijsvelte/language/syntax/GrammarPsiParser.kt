package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.NO_TOKEN
import com.avi12.intellijsvelte.language.grammar.ParseNode
import com.avi12.intellijsvelte.language.grammar.parseTokens
import com.intellij.lang.ASTNode
import com.intellij.lang.PsiBuilder
import com.intellij.lang.PsiParser
import com.intellij.openapi.progress.ProgressManager
import com.intellij.psi.tree.IElementType

/** Reads the builder's tokens, parses them with the grammar and marks the tree found on the builder. */
internal class GrammarPsiParser(
  private val grammar: HostGrammar
) : PsiParser {
  override fun parse(
    root: IElementType,
    builder: PsiBuilder
  ): ASTNode {
    val file = builder.mark()
    val tables = grammar.tables
    val tree = parseTokens(tables, readTokens(builder, tables), ProgressManager::checkCanceled)
    replay(builder, tables, tree)
    while (!builder.eof()) {
      builder.advanceLexer()
    }
    file.done(root)
    return builder.treeBuilt
  }

  private fun readTokens(
    builder: PsiBuilder,
    tables: GrammarTables
  ): IntArray {
    val indexes = tables.tokens.indices.associateBy { grammar.tokenType(tables.tokens[it]) }
    val start = builder.mark()
    val tokens = ArrayList<Int>()
    while (!builder.eof()) {
      tokens += indexes[builder.tokenType] ?: NO_TOKEN
      builder.advanceLexer()
    }
    start.rollbackTo()
    return tokens.toIntArray()
  }

  /** A node whose children are being marked. */
  private class Open(
    val children: Iterator<ParseNode>,
    val close: () -> Unit
  )

  /** Marks the tree without recursion: a long chain of operators makes it very deep. */
  private fun replay(
    builder: PsiBuilder,
    tables: GrammarTables,
    tree: List<ParseNode>
  ) {
    val open = ArrayDeque(listOf(Open(tree.iterator()) {}))
    while (open.isNotEmpty()) {
      val top = open.last()
      if (!top.children.hasNext()) {
        top.close()
        open.removeLast()
        continue
      }
      when (val node = top.children.next()) {
        ParseNode.Leaf -> {
          builder.advanceLexer()
        }

        is ParseNode.Branch -> {
          val marker = builder.mark()
          val type = grammar.nodeType(tables.rules[node.rule].name)
          open.addLast(Open(node.children.iterator()) { marker.done(type) })
        }

        is ParseNode.Error -> {
          val marker = builder.mark()
          open.addLast(Open(node.children.iterator()) { marker.error(node.message) })
        }
      }
    }
  }
}
