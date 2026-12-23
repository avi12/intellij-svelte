package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.fileTypes.PlainSyntaxHighlighter
import com.intellij.openapi.fileTypes.SyntaxHighlighter
import com.intellij.openapi.options.colors.AttributesDescriptor
import com.intellij.openapi.options.colors.ColorDescriptor
import com.intellij.openapi.options.colors.ColorSettingsPage
import javax.swing.Icon

/**
 * The plugin's page under Settings > Editor > Color Scheme: one entry per style of its highlighting providers, each
 * shown in the demo text by its own name. It reads the styles when it opens, so a style added in `dev` is listed.
 */
internal class HostHighlightingColorPage :
  ColorSettingsPage,
  HostExtension {
  override fun getDisplayName(): String =
    HighlightingPage.title(LanguageKind.HIGHLIGHTING.providers.map { it.settings })

  override fun getAttributeDescriptors(): Array<AttributesDescriptor> =
    allStyles.map { AttributesDescriptor(it.displayName, keyOf(it)) }.toTypedArray()

  override fun getColorDescriptors(): Array<ColorDescriptor> = ColorDescriptor.EMPTY_ARRAY

  override fun getDemoText(): String = HighlightingPage.demoText(allStyles)

  override fun getHighlighter(): SyntaxHighlighter = PlainSyntaxHighlighter()

  override fun getAdditionalHighlightingTagToDescriptorMap(): Map<String, TextAttributesKey> =
    allStyles.withIndex().associate { (index, style) -> HighlightingPage.tagOf(index) to keyOf(style) }

  override fun getIcon(): Icon? = null
}
