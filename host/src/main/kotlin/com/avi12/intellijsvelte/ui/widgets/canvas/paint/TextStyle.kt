package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import java.awt.font.TextAttribute

/** `fontVariantCaps` values, by the plugin's numbers, drawn as small capitals. */
internal val SMALL_CAPS = 1..4

/** Those of [SMALL_CAPS] that shrink capitals too. */
internal val ALL_SMALL_CAPS = setOf(2, 4)

/** The text settings beyond the font, alignment and baseline; spacings are CSS pixels. */
internal data class TextStyle(
  val isRightToLeft: Boolean = false,
  val letterSpacing: Float = 0f,
  val wordSpacing: Float = 0f,
  val isKerned: Boolean = true,
  val stretch: Float = 1f,
  val caps: Int = 0
) {
  /** What the font itself is derived with. */
  fun attributes(): Map<TextAttribute, Any> {
    val kerning = TextAttribute.KERNING_ON.takeIf { isKerned } ?: 0
    return mapOf(TextAttribute.KERNING to kerning, TextAttribute.WIDTH to stretch)
  }

  companion object {
    fun of(reader: CommandReader): TextStyle =
      TextStyle(
        reader.flag(),
        reader.number().toFloat(),
        reader.number().toFloat(),
        reader.flag(),
        reader.number().toFloat(),
        reader.int()
      )
  }
}
