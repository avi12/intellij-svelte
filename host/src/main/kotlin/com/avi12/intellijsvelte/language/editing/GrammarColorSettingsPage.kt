package com.avi12.intellijsvelte.language.editing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.GrammarHighlighter
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.avi12.intellijsvelte.language.syntax.colorKey
import com.intellij.openapi.fileTypes.SyntaxHighlighter
import com.intellij.openapi.options.colors.AttributesDescriptor
import com.intellij.openapi.options.colors.ColorDescriptor
import com.intellij.openapi.options.colors.ColorSettingsPage
import javax.swing.Icon

/** The language's page under Editor | Color Scheme: its tokens' colors; the build writes a subclass per language. */
open class GrammarColorSettingsPage(
  private val grammar: HostGrammar
) : ColorSettingsPage,
  HostExtension {
  override fun getDisplayName(): String = grammar.language.displayName

  override fun getAttributeDescriptors(): Array<AttributesDescriptor> =
    grammar.tables.tokens
      .mapNotNull { it.color }
      .distinct()
      .sorted()
      .map { color ->
        val words = color.name.lowercase().replace('_', ' ')
        AttributesDescriptor(words.replaceFirstChar(Char::uppercaseChar), colorKey(grammar, color))
      }.toTypedArray()

  override fun getColorDescriptors(): Array<ColorDescriptor> = ColorDescriptor.EMPTY_ARRAY

  override fun getDemoText(): String = grammar.tables.editing.sample ?: grammar.language.displayName

  override fun getHighlighter(): SyntaxHighlighter = GrammarHighlighter(grammar)

  override fun getAdditionalHighlightingTagToDescriptorMap(): Nothing? = null

  override fun getIcon(): Icon? = null
}
