package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.EditorFont
import com.intellij.util.ui.UIUtil
import java.awt.Font
import java.util.concurrent.ConcurrentHashMap

/** Which families are installed, and which one stands for each generic family of CSS. */
internal object FontFamilies {
  // The fonts of Windows, macOS and Linux, whichever is there
  private val candidates =
    mapOf(
      "cursive" to listOf("Segoe Script", "Comic Sans MS", "Snell Roundhand", "Apple Chancery", "Z003"),
      "fantasy" to listOf("Impact", "Papyrus", "Gabriola", "Luminari"),
      "math" to listOf("Cambria Math", "STIX Two Math", "Latin Modern Math", "Noto Sans Math"),
      "emoji" to listOf("Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji"),
      "fangsong" to listOf("FangSong", "STFangsong", "Noto Serif CJK SC")
    )
  private val logical = setOf(Font.DIALOG, Font.DIALOG_INPUT, Font.SANS_SERIF, Font.SERIF, Font.MONOSPACED)
  private val installed by lazy { ConcurrentHashMap<String, Boolean>() }

  /** Whether a family, or a single face by its full name, is installed. */
  fun isInstalled(name: String): Boolean =
    installed.computeIfAbsent(name) {
      // Java gives its own dialog font for a name it does not know
      name in logical || Font(name, Font.PLAIN, 1).family != Font.DIALOG
    }

  /** The family of a font that shows emoji in color, or null when none is installed. */
  fun emoji(): String? = firstOf("emoji")

  /** The installed family [asked] stands for, or null when it is not installed. */
  fun resolve(asked: String): String? =
    when (asked) {
      "system-ui", "ui-sans-serif", "ui-rounded" -> UIUtil.getLabelFont().family
      Font.MONOSPACED, "ui-monospace" -> EditorFont.familyOf(Font.MONOSPACED)
      "ui-serif" -> Font.SERIF
      in candidates -> firstOf(asked) ?: Font.SANS_SERIF
      else -> asked.takeIf(::isInstalled)
    }

  private fun firstOf(generic: String): String? = candidates.getValue(generic).firstOrNull(::isInstalled)
}
