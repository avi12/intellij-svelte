package com.avi12.intellijsvelte.workspace

import java.awt.event.InputEvent
import java.awt.event.KeyEvent
import javax.swing.KeyStroke

/** One key going down or coming up, as `java.awt.Robot` is told. */
internal data class KeyPress(
  val keyCode: Int,
  val isDown: Boolean
)

/** A keystroke the app asked for: the modifier keys held, in the order they go down, and the key itself. */
internal data class KeyChord(
  val modifiers: List<Int>,
  val keyCode: Int
) {
  /** Modifiers down, the key down and up, modifiers up in reverse: what a hand does. */
  fun presses(): List<KeyPress> =
    modifiers.map { KeyPress(it, true) } +
      KeyPress(keyCode, true) +
      KeyPress(keyCode, false) +
      modifiers.reversed().map { KeyPress(it, false) }
}

/**
 * Reads keystrokes in the syntax of a shortcut in `plugin.xml`, which is `KeyStroke`'s own: `control shift P`,
 * `alt F10`, `ENTER`. The case of a word and a `+` between words do not matter, and the names a keyboard prints
 * (`ctrl`, `cmd`, `option`) are understood.
 */
internal object KeyChords {
  private val separators = Regex("[\\s+]+")
  private val aliases =
    mapOf("ctrl" to "control", "cmd" to "meta", "command" to "meta", "win" to "meta", "option" to "alt")
  private val modifierKeys =
    listOf(
      InputEvent.CTRL_DOWN_MASK to KeyEvent.VK_CONTROL,
      InputEvent.SHIFT_DOWN_MASK to KeyEvent.VK_SHIFT,
      InputEvent.ALT_DOWN_MASK to KeyEvent.VK_ALT,
      InputEvent.ALT_GRAPH_DOWN_MASK to KeyEvent.VK_ALT_GRAPH,
      InputEvent.META_DOWN_MASK to KeyEvent.VK_META
    )

  /** [isWindows]: `java.awt.Robot` presses the Windows key as `VK_WINDOWS` and refuses `VK_META` there. */
  fun parse(
    keys: String,
    isWindows: Boolean = false
  ): KeyChord {
    val words = keys.trim().split(separators).filter { it.isNotEmpty() }
    val modifiers = words.dropLast(1).map { word -> word.lowercase().let { aliases[it] ?: it } }
    val normalized = (modifiers + words.takeLast(1).map { it.uppercase() }).joinToString(" ")
    val stroke = KeyStroke.getKeyStroke(normalized)
    val isKey = stroke != null && stroke.keyCode != KeyEvent.VK_UNDEFINED
    require(isKey) {
      "\"$keys\" is not a keystroke: write the modifiers, then one key, like \"control shift P\", \"alt F10\" or \"ENTER\""
    }
    val held =
      modifierKeys
        .filter { (mask, _) -> stroke.modifiers and mask != 0 }
        .map { (_, keyCode) ->
          val isWindowsKey = isWindows && keyCode == KeyEvent.VK_META
          KeyEvent.VK_WINDOWS.takeIf { isWindowsKey } ?: keyCode
        }
    return KeyChord(held, stroke.keyCode)
  }
}
