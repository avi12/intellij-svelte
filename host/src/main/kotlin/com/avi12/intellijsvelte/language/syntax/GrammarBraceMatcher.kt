package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lang.BracePair
import com.intellij.lang.PairedBraceMatcher
import com.intellij.psi.PsiFile
import com.intellij.psi.tree.IElementType

/** The language's `bracePairs` among the grammar's literals; the build writes a subclass per language. */
open class GrammarBraceMatcher(
  private val grammar: HostGrammar
) : PairedBraceMatcher,
  HostExtension {
  override fun getPairs(): Array<BracePair> {
    val tables = grammar.tables
    val pairs =
      tables.outline.braces.map { pair ->
        val open = tables.tokens[pair.open]
        BracePair(grammar.tokenType(open), grammar.tokenType(tables.tokens[pair.close]), open.name == "{")
      }
    return pairs.toTypedArray()
  }

  override fun isPairedBracesAllowedBeforeType(
    lbraceType: IElementType,
    contextType: IElementType?
  ): Boolean = true

  override fun getCodeConstructStart(
    file: PsiFile,
    openingBraceOffset: Int
  ): Int = openingBraceOffset
}
