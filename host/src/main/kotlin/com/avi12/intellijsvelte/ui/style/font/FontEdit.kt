package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.text.FontPalette
import com.avi12.intellijsvelte.ui.style.text.FontSettings

/** What is changed in a font file before Java reads it, which Java has no setting for. */
internal data class FontEdit(
  val palette: FontPalette? = null
) {
  fun apply(font: ByteArray): ByteArray = font

  companion object {
    fun of(settings: FontSettings): FontEdit = FontEdit(settings.palette)
  }
}
