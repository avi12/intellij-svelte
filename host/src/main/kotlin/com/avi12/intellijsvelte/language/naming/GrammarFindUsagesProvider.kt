package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.grammar.TokenColor
import com.avi12.intellijsvelte.language.grammar.TokenKind
import com.avi12.intellijsvelte.language.syntax.GrammarTokenLexer
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.lang.cacheBuilder.DefaultWordsScanner
import com.intellij.lang.cacheBuilder.WordsScanner
import com.intellij.lang.findUsages.FindUsagesProvider
import com.intellij.psi.PsiElement

/** Find Usages of declared names, and the words the IDE indexes; the build writes a subclass per language. */
open class GrammarFindUsagesProvider(
  private val grammar: HostGrammar
) : FindUsagesProvider,
  HostExtension {
  override fun getWordsScanner(): WordsScanner {
    val tables = grammar.tables
    val names = nameTokens(tables).map { tables.tokens[it] }.toSet()
    return DefaultWordsScanner(
      GrammarTokenLexer(grammar),
      grammar.tokenSet { it in names },
      grammar.tokenSet { it.kind == TokenKind.COMMENT },
      grammar.tokenSet { it.color == TokenColor.STRING }
    )
  }

  override fun canFindUsagesFor(psiElement: PsiElement): Boolean = psiElement is GrammarNamedElement

  override fun getHelpId(psiElement: PsiElement): String? = null

  override fun getType(element: PsiElement): String = PsiNameTree.ruleOf(element).orEmpty()

  override fun getDescriptiveName(element: PsiElement): String = PsiNameTree.nameOf(element).orEmpty()

  override fun getNodeText(
    element: PsiElement,
    useFullName: Boolean
  ): String = PsiNameTree.nameOf(element).orEmpty()
}
