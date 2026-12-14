package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.decorations.ColorExpression
import com.avi12.intellijsvelte.decorations.currentContext
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.editor.colors.EditorColorsScheme
import com.intellij.openapi.editor.colors.TextAttributesKey
import com.intellij.openapi.editor.markup.TextAttributes
import java.awt.Color

/** Every style of every highlighting provider, in the build's order; read again when the plugin changes. */
internal val allStyles: List<HighlightStyle>
  get() = LanguageKind.HIGHLIGHTING.providers.flatMap { HighlightStyle.parseAll(it.settings) }

/** The style's key of the color scheme, inheriting from its `inheritsFrom`: what the settings page recolors. */
internal fun keyOf(style: HighlightStyle): TextAttributesKey =
  TextAttributesKey.createTextAttributesKey(style.key, style.inheritsFrom?.let(TextAttributesKey::find))

/**
 * What a style draws in [scheme] when the user has not recolored its key there: the inherited look with the style's
 * own colours and font over it. Null means the key alone says it: the user recolored it, or the style adds nothing.
 */
internal fun ownLookOf(
  style: HighlightStyle,
  scheme: EditorColorsScheme
) = keyOf(style).takeIf { style.hasOwnLook && scheme.getAttributes(it, false) == null }?.let { key ->
  val attributes = scheme.getAttributes(key)?.clone() ?: TextAttributes()
  style.foreground?.let(::colorOrNull)?.let(attributes::setForegroundColor)
  style.background?.let(::colorOrNull)?.let(attributes::setBackgroundColor)
  style.font?.let { attributes.fontType = it.fontType }
  attributes
}

/** A colour the app wrote, worked out for the current theme; one that cannot be is not drawn. */
private fun colorOrNull(text: String): Color? =
  runCatching { ColorExpression.parse(text).resolve(currentContext()) }.getOrNull()
