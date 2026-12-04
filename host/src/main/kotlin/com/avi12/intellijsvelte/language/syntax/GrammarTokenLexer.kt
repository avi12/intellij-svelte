package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.NO_TOKEN
import com.avi12.intellijsvelte.language.grammar.scanToken
import com.intellij.lexer.LexerBase
import com.intellij.psi.TokenType
import com.intellij.psi.tree.IElementType

/** The platform's lexer over a grammar's automaton: stateless, so highlighting may restart at any token. */
internal class GrammarTokenLexer(
  private val grammar: HostGrammar
) : LexerBase() {
  private var tables: GrammarTables? = null
  private var buffer: CharSequence = ""
  private var limit = 0
  private var start = 0
  private var end = 0
  private var type: IElementType? = null

  override fun start(
    buffer: CharSequence,
    startOffset: Int,
    endOffset: Int,
    initialState: Int
  ) {
    tables = grammar.tables
    this.buffer = buffer
    limit = endOffset
    end = startOffset
    advance()
  }

  override fun advance() {
    start = end
    val current = tables
    val isDone = current == null || start >= limit
    if (isDone) {
      type = null
      return
    }
    val scanned = scanToken(current.lexer, buffer, start, limit)
    end = scanned.end
    val isUnknown = scanned.token == NO_TOKEN
    if (isUnknown) {
      type = TokenType.BAD_CHARACTER
      return
    }
    type = grammar.tokenType(current.tokens[scanned.token])
  }

  override fun getState(): Int = 0

  override fun getTokenType(): IElementType? = type

  override fun getTokenStart(): Int = start

  override fun getTokenEnd(): Int = end

  override fun getBufferSequence(): CharSequence = buffer

  override fun getBufferEnd(): Int = limit
}
