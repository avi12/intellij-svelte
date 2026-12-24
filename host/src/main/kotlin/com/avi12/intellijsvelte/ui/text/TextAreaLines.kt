package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.text.LineStrictness
import com.avi12.intellijsvelte.ui.style.text.WordBreak
import com.intellij.util.ui.JBUI
import javax.swing.JTextArea
import kotlin.math.roundToInt

private const val SWING_TAB = 8

/** What of a style's lines Swing's own text area can do: whether they wrap, whether inside words, and how wide a tab is. */
internal object TextAreaLines {
  fun apply(
    area: JTextArea,
    style: Style
  ) {
    val rules = style.text.lines
    // A text area wraps unless its style says not to
    area.lineWrap = rules.space.isWrapping != false
    val isBreakingWords = rules.wordBreak == WordBreak.BREAK_ALL || rules.strictness == LineStrictness.ANYWHERE
    area.wrapStyleWord = !isBreakingWords
    area.tabSize = tabOf(area, style)
  }

  private fun tabOf(
    area: JTextArea,
    style: Style
  ): Int {
    val tab = style.text.lines.tab ?: return SWING_TAB
    tab.spaces?.let { return it.roundToInt() }
    val length = tab.length?.on(LengthBasis(null, JBUI.scale(1f).toDouble())) ?: return SWING_TAB
    // Swing counts a tab in the letters its columns are counted in
    return (length / area.getFontMetrics(area.font).charWidth('m').coerceAtLeast(1)).roundToInt()
  }
}
