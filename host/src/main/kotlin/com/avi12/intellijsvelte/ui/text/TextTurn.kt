package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.text.WritingMode
import com.avi12.intellijsvelte.ui.text.lines.PlacedText
import java.awt.Graphics2D

/** A text laid out as one that runs across, turned to run down or up. */
internal object TextTurn {
  fun paint(
    g: Graphics2D,
    width: Double,
    height: Double,
    writing: WritingMode,
    draw: (Graphics2D) -> Unit
  ) {
    val pen = g.create() as Graphics2D
    try {
      if (writing.isUpward) {
        pen.translate(0.0, height)
        pen.rotate(-Math.PI / 2)
      } else {
        // Turned to run down, the lines follow each other to the left
        pen.translate(width, 0.0)
        pen.rotate(Math.PI / 2)
      }
      draw(pen)
    } finally {
      pen.dispose()
    }
  }

  /** The lines in the order that puts them to the right of each other once they are turned to run down. */
  fun ordered(
    placed: PlacedText,
    width: Double,
    writing: WritingMode
  ): PlacedText {
    val isReversed = writing.isRightward && !writing.isUpward
    if (!isReversed) {
      return placed
    }
    val lines = placed.lines.map { it.at(width - it.top - it.height) }
    return PlacedText(placed.text, lines, placed.width, placed.height, placed.trimmedTop, placed.isCut)
  }
}
