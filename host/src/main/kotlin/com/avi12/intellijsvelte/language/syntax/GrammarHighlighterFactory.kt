package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.language.grammar.TokenColor
import com.intellij.lexer.Lexer
import com.intellij.openapi.editor.DefaultLanguageHighlighterColors
import com.intellij.openapi.editor.HighlighterColors
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.fileTypes.SyntaxHighlighter
import com.intellij.openapi.fileTypes.SyntaxHighlighterBase
import com.intellij.openapi.fileTypes.SyntaxHighlighterFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.TokenType
import com.intellij.psi.tree.IElementType

private val ATTRIBUTES: Map<TokenColor, TextAttributesKey> by lazy {
  mapOf(
    TokenColor.BLOCK_COMMENT to DefaultLanguageHighlighterColors.BLOCK_COMMENT,
    TokenColor.BRACES to DefaultLanguageHighlighterColors.BRACES,
    TokenColor.BRACKETS to DefaultLanguageHighlighterColors.BRACKETS,
    TokenColor.CLASS_NAME to DefaultLanguageHighlighterColors.CLASS_NAME,
    TokenColor.COMMA to DefaultLanguageHighlighterColors.COMMA,
    TokenColor.CONSTANT to DefaultLanguageHighlighterColors.CONSTANT,
    TokenColor.DOC_COMMENT to DefaultLanguageHighlighterColors.DOC_COMMENT,
    TokenColor.DOT to DefaultLanguageHighlighterColors.DOT,
    TokenColor.FUNCTION_CALL to DefaultLanguageHighlighterColors.FUNCTION_CALL,
    TokenColor.FUNCTION_DECLARATION to DefaultLanguageHighlighterColors.FUNCTION_DECLARATION,
    TokenColor.IDENTIFIER to DefaultLanguageHighlighterColors.IDENTIFIER,
    TokenColor.KEYWORD to DefaultLanguageHighlighterColors.KEYWORD,
    TokenColor.LABEL to DefaultLanguageHighlighterColors.LABEL,
    TokenColor.LINE_COMMENT to DefaultLanguageHighlighterColors.LINE_COMMENT,
    TokenColor.LOCAL_VARIABLE to DefaultLanguageHighlighterColors.LOCAL_VARIABLE,
    TokenColor.MARKUP_ATTRIBUTE to DefaultLanguageHighlighterColors.MARKUP_ATTRIBUTE,
    TokenColor.MARKUP_TAG to DefaultLanguageHighlighterColors.MARKUP_TAG,
    TokenColor.METADATA to DefaultLanguageHighlighterColors.METADATA,
    TokenColor.NUMBER to DefaultLanguageHighlighterColors.NUMBER,
    TokenColor.OPERATION_SIGN to DefaultLanguageHighlighterColors.OPERATION_SIGN,
    TokenColor.PARAMETER to DefaultLanguageHighlighterColors.PARAMETER,
    TokenColor.PARENTHESES to DefaultLanguageHighlighterColors.PARENTHESES,
    TokenColor.PREDEFINED_SYMBOL to DefaultLanguageHighlighterColors.PREDEFINED_SYMBOL,
    TokenColor.SEMICOLON to DefaultLanguageHighlighterColors.SEMICOLON,
    TokenColor.STRING to DefaultLanguageHighlighterColors.STRING,
    TokenColor.VALID_STRING_ESCAPE to DefaultLanguageHighlighterColors.VALID_STRING_ESCAPE
  )
}

private class GrammarHighlighter(
  private val grammar: HostGrammar
) : SyntaxHighlighterBase() {
  private val colors: Map<IElementType, TextAttributesKey> =
    grammar.tables.tokens
      .mapNotNull { token -> token.color?.let { grammar.tokenType(token) to ATTRIBUTES.getValue(it) } }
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
) : SyntaxHighlighterFactory() {
  override fun getSyntaxHighlighter(
    project: Project?,
    virtualFile: VirtualFile?
  ): SyntaxHighlighter = GrammarHighlighter(grammar)
}
