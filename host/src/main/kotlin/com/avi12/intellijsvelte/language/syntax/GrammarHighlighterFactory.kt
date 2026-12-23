package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.lexer.Lexer
import com.intellij.openapi.editor.HighlighterColors
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.fileTypes.SyntaxHighlighter
import com.intellij.openapi.fileTypes.SyntaxHighlighterBase
import com.intellij.openapi.fileTypes.SyntaxHighlighterFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.TokenType
import com.intellij.psi.tree.IElementType

internal class GrammarHighlighter(
  private val grammar: HostGrammar
) : SyntaxHighlighterBase() {
  private val colors: Map<IElementType, TextAttributesKey> =
    grammar.tables.tokens
      .mapNotNull { token -> token.color?.let { grammar.tokenType(token) to colorKey(grammar, it) } }
      .toMap()

  override fun getHighlightingLexer(): Lexer = GrammarTokenLexer(grammar)

  override fun getTokenHighlights(tokenType: IElementType): Array<TextAttributesKey> {
    val isUnknown = tokenType == TokenType.BAD_CHARACTER
    if (isUnknown) {
      return pack(HighlighterColors.BAD_CHARACTER)
    }
    return pack(colors[tokenType])
  }
}

/** The colors of one grammar's tokens; the build writes a subclass per language. */
open class GrammarHighlighterFactory(
  private val grammar: HostGrammar
) : SyntaxHighlighterFactory(),
  HostExtension {
  override fun getSyntaxHighlighter(
    project: Project?,
    virtualFile: VirtualFile?
  ): SyntaxHighlighter = GrammarHighlighter(grammar)
}
