package com.avi12.intellijsvelte.language.editing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.codeInsight.editorActions.QuoteHandler
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.highlighter.HighlighterIterator
import com.intellij.psi.TokenType

/** Types the grammar's `quotes` in pairs; the build writes a subclass per language. */
open class GrammarQuoteHandler(
  private val grammar: HostGrammar
) : QuoteHandler,
  HostExtension {
  private fun isQuote(
    iterator: HighlighterIterator,
    offset: Int
  ): Boolean = iterator.document.charsSequence.getOrNull(offset) in grammar.tables.editing.quotes

  override fun isOpeningQuote(
    iterator: HighlighterIterator,
    offset: Int
  ): Boolean = offset == iterator.start && isQuote(iterator, offset)

  override fun isClosingQuote(
    iterator: HighlighterIterator,
    offset: Int
  ): Boolean = offset > iterator.start && offset == iterator.end - 1 && isQuote(iterator, offset)

  // A quote that closes nothing is a character no token starts with
  override fun hasNonClosedLiteral(
    editor: Editor,
    iterator: HighlighterIterator,
    offset: Int
  ): Boolean = iterator.tokenType == TokenType.BAD_CHARACTER

  override fun isInsideLiteral(iterator: HighlighterIterator): Boolean =
    iterator.end - iterator.start > 1 && isQuote(iterator, iterator.start)
}
