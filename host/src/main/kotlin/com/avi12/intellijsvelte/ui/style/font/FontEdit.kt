package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.font.sfnt.FontAxes
import com.avi12.intellijsvelte.ui.style.font.sfnt.FontColors
import com.avi12.intellijsvelte.ui.style.font.sfnt.FontNames
import com.avi12.intellijsvelte.ui.style.font.sfnt.FontTables
import com.avi12.intellijsvelte.ui.style.font.sfnt.VariableFont
import com.avi12.intellijsvelte.ui.style.text.FontPalette
import com.avi12.intellijsvelte.ui.style.text.FontSettings

/** What is changed in a font file before Java reads it, which Java has no setting for. */
internal data class FontEdit(
  /** Where a variable font is on its axes, by their tags. */
  val axes: Map<String, Double> = emptyMap(),
  val palette: FontPalette? = null
) {
  /** The font of [file] with the change made to it, called [name], which has to be another one for every font. */
  fun apply(
    file: ByteArray,
    name: String
  ): ByteArray {
    val tables = FontTables.read(file)
    // The outlines of an OpenType font with curves of its own kind move by another table, which is not read
    val variable = FontAxes.of(tables)?.takeIf { tables["gvar"] != null }?.let { VariableFont(tables, it) }
    val shaped = variable?.at(axes) ?: tables
    val colors = palette?.let { shaped["CPAL"]?.let(::FontColors)?.with(it) }
    val colored = colors?.let { shaped.with(mapOf("CPAL" to it)) } ?: shaped
    return colored.with(mapOf("name" to FontNames.of(name))).toBytes()
  }

  companion object {
    /** The change for a text of a weight and a size, of a font that has the axes [has] says. */
    fun of(
      settings: FontSettings,
      look: AxisLook,
      has: Set<String>
    ): FontEdit {
      val usual =
        mapOf(
          "wght" to look.weight,
          "wdth" to settings.width,
          "slnt" to settings.slant?.unaryMinus(),
          "opsz" to look.size.takeIf { settings.isOpticallySized }
        )
      val asked =
        usual.mapNotNull { (tag, value) -> value?.let { tag to it } } +
          look.own.mapNotNull(::axisOf) + settings.variations.toList()
      return FontEdit(asked.toMap().filterKeys { it in has }, settings.palette)
    }

    private fun axisOf(written: String): Pair<String, Double>? =
      written.substringAfter('=').toDoubleOrNull()?.let { written.substringBefore('=') to it }
  }
}

/** What of a text's look a variable font has axes for. */
internal class AxisLook(
  /** Null when the style asks for no weight of its own. */
  val weight: Double?,
  /** The size in CSS pixels, which the optical size follows. */
  val size: Double,
  /** `font-variation-settings` of the `@font-face`. */
  val own: List<String> = emptyList()
)
