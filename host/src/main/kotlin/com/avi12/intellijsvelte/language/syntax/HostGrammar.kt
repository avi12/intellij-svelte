package com.avi12.intellijsvelte.language.syntax

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.dev.resources.grammarGeneration
import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.Reloadable
import com.avi12.intellijsvelte.language.grammar.TokenInfo
import com.avi12.intellijsvelte.language.grammar.TokenKind
import com.avi12.intellijsvelte.language.grammar.readGrammarTables
import com.intellij.lang.Language
import com.intellij.psi.TokenType
import com.intellij.psi.templateLanguages.TemplateDataElementType
import com.intellij.psi.tree.IElementType
import com.intellij.psi.tree.IFileElementType
import com.intellij.psi.tree.OuterLanguageElementType
import com.intellij.psi.tree.TokenSet
import java.util.concurrent.ConcurrentHashMap
import kotlin.io.path.readText

/** What a token or node of a grammar is in the PSI tree: one per name for as long as the plugin is loaded. */
internal class GrammarElementType(
  val name: String,
  val isNode: Boolean,
  val isLiteral: Boolean,
  language: Language
) : IElementType(name, language)

/**
 * One language's grammar: its tables, read from the plugin's [resource] (from disk in a development run, again after
 * each edit), and the element types of its tokens and nodes.
 */
open class HostGrammar(
  internal val language: Language,
  private val resource: String
) {
  internal val fileType: IFileElementType by lazy { IFileElementType(language) }
  private val types = ConcurrentHashMap<String, GrammarElementType>()
  private val loaded = Reloadable(::grammarGeneration, ::load)

  internal val tables: GrammarTables get() = loaded.get()

  // The platform keeps every element type for the run, so one is made per other language and token
  private val templateTypes = ConcurrentHashMap<String, TemplateDataElementType>()
  private val outerType: IElementType by lazy { OuterLanguageElementType("OUTER", language) }

  internal fun templateDataType(
    dataLanguage: Language,
    content: IElementType
  ): TemplateDataElementType =
    templateTypes.computeIfAbsent("${dataLanguage.id} $content") {
      TemplateDataElementType("${language.id} ${dataLanguage.id} $content", language, content, outerType)
    }

  internal fun tokenType(token: TokenInfo): IElementType {
    val isSpacing = token.kind == TokenKind.WHITESPACE
    if (isSpacing) {
      return TokenType.WHITE_SPACE
    }
    val key = "token ${token.isLiteral} ${token.name}"
    return types.computeIfAbsent(key) { GrammarElementType(token.name, false, token.isLiteral, language) }
  }

  internal fun tokenSet(isIncluded: (TokenInfo) -> Boolean): TokenSet {
    val included = tables.tokens.filter(isIncluded).map(::tokenType)
    return included.fold(TokenSet.EMPTY) { set, type -> TokenSet.orSet(set, TokenSet.create(type)) }
  }

  internal fun nodeType(name: String): IElementType =
    types.computeIfAbsent("node $name") { GrammarElementType(name, true, false, language) }

  private fun load(): GrammarTables {
    val text =
      DevResources.file(resource)?.readText()
        ?: javaClass.getResource("/$resource")?.readText()
        ?: error("The plugin has no $resource; build it again")
    return readGrammarTables(text)
  }
}
