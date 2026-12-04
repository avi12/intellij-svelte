package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.language.grammar.TokenColor
import com.avi12.intellijsvelte.language.grammar.TokenInfo
import com.avi12.intellijsvelte.language.grammar.TokenKind
import com.intellij.extapi.psi.ASTWrapperPsiElement
import com.intellij.extapi.psi.PsiFileBase
import com.intellij.lang.ASTNode
import com.intellij.lang.ParserDefinition
import com.intellij.lang.PsiParser
import com.intellij.lexer.Lexer
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.project.Project
import com.intellij.psi.FileViewProvider
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.tree.IFileElementType
import com.intellij.psi.tree.TokenSet

/** The lexer, parser and PSI of one grammar; the build writes a subclass per language. */
open class GrammarParserDefinition(
  private val grammar: HostGrammar
) : ParserDefinition {
  override fun createLexer(project: Project?): Lexer = GrammarTokenLexer(grammar)

  override fun createParser(project: Project?): PsiParser = GrammarPsiParser(grammar)

  override fun getFileNodeType(): IFileElementType = grammar.fileType

  override fun getCommentTokens(): TokenSet =
    tokenSet {
      it.kind == TokenKind.COMMENT
    }

  override fun getStringLiteralElements(): TokenSet =
    tokenSet {
      it.color == TokenColor.STRING
    }

  override fun createElement(node: ASTNode): PsiElement = ASTWrapperPsiElement(node)

  override fun createFile(viewProvider: FileViewProvider): PsiFile = GrammarFile(viewProvider, grammar)

  private fun tokenSet(isIncluded: (TokenInfo) -> Boolean): TokenSet {
    val types =
      grammar.tables.tokens
        .filter(isIncluded)
        .map(grammar::tokenType)
    return types.fold(TokenSet.EMPTY) { set, type -> TokenSet.orSet(set, TokenSet.create(type)) }
  }
}

private class GrammarFile(
  viewProvider: FileViewProvider,
  grammar: HostGrammar
) : PsiFileBase(viewProvider, grammar.language) {
  override fun getFileType(): FileType = viewProvider.fileType
}
