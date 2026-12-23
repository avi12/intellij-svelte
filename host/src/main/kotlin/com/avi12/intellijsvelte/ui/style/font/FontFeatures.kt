package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.text.FontSettings
import com.avi12.intellijsvelte.ui.style.text.TextRendering
import com.intellij.openapi.diagnostic.logger
import com.jetbrains.JBR
import java.awt.Font
import java.awt.font.TextAttribute

// Java switches these two on and off together, by an attribute of the font
private val JOINING = setOf("liga", "clig", "calt")
private const val ON = "1"

/** The OpenType features of a font, which only JetBrains's own Java can switch: with another one the font stays as it is. */
internal object FontFeatures {
  private val extensions by lazy {
    runCatching { JBR.getFontExtensions() }
      .onFailure { logger<FontFeatures>().info("no font features on this Java", it) }
      .getOrNull()
  }

  fun isAvailable(
    font: Font,
    feature: String
  ): Boolean = feature.substringBefore('=') in extensions?.getAvailableFeatures(font).orEmpty()

  /** [font] with the features written as `smcp=1`; the later one of a tag wins. */
  fun apply(
    font: Font,
    features: List<String>
  ): Font {
    val own = features.associate { it.substringBefore('=') to it.substringAfter('=') } - JOINING
    if (own.isEmpty()) {
      return font
    }
    return derive(font, features = own.map { (tag, value) -> "$tag=$value" }.toTypedArray())
  }

  private fun derive(
    font: Font,
    vararg features: String
  ): Font = extensions?.deriveFontWithFeatures(font, *features) ?: font

  /** What of [settings] Java has an attribute for: pairs of letters that move closer, and letters that join. */
  fun attributes(settings: FontSettings): Map<TextAttribute, Any> {
    val asked = settings.features.lastOrNull { it.substringBefore('=') in JOINING }
    val isLegible = settings.rendering == TextRendering.LEGIBILITY || settings.rendering == TextRendering.GEOMETRIC
    val isJoined = asked?.let { it.substringAfter('=') == ON } ?: isLegible
    val isKerned = settings.isKerned ?: isLegible
    return buildMap {
      if (isJoined) {
        put(TextAttribute.LIGATURES, TextAttribute.LIGATURES_ON)
      }
      if (isKerned) {
        put(TextAttribute.KERNING, TextAttribute.KERNING_ON)
      }
    }
  }
}
