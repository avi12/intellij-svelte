package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TextAlign
import com.avi12.intellijsvelte.ui.style.text.LineAlign
import com.avi12.intellijsvelte.ui.style.text.TextOrientation
import com.avi12.intellijsvelte.ui.style.text.TextStyle
import com.avi12.intellijsvelte.ui.text.lines.Characters

/** Which letters stand in a line that runs down; null when none does. */
internal fun TextStyle.uprightRule(): ((Int) -> Boolean)? {
  val isLying = writing == null || writing.isSideways || orientation == TextOrientation.SIDEWAYS
  return when {
    isLying -> null
    orientation == TextOrientation.UPRIGHT -> { _ -> true }
    else -> Characters::isUpright
  }
}

/** Where the lines of a text sit in its box. */
internal fun Style.lineAlign(): LineAlign {
  if (text.lines.isJustified) {
    return LineAlign.JUSTIFY
  }
  return when (appearance.textAlign) {
    TextAlign.CENTER -> LineAlign.CENTER
    TextAlign.END -> LineAlign.END
    TextAlign.LEFT -> LineAlign.LEFT
    TextAlign.RIGHT -> LineAlign.RIGHT
    TextAlign.START, null -> LineAlign.START
  }
}
