package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.language.grammar.TokenColor
import com.intellij.openapi.editor.DefaultLanguageHighlighterColors
import com.intellij.openapi.editor.colors.TextAttributesKey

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

/**
 * One language's own key for [color], which falls back to the IDE's default: what the color settings page changes.
 * The name fixes the fallback, so an edited grammar asks for the same key again.
 */
internal fun colorKey(
  grammar: HostGrammar,
  color: TokenColor
): TextAttributesKey =
  TextAttributesKey.createTextAttributesKey("${grammar.language.id}.${color.name}", ATTRIBUTES.getValue(color))
