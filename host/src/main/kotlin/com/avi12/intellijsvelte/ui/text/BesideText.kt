package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.text.lines.FreeRoom
import com.avi12.intellijsvelte.ui.text.lines.Initial
import com.avi12.intellijsvelte.ui.text.lines.PlacedText
import com.avi12.intellijsvelte.ui.text.lines.TextFlow

/** A text laid out in the room beside floats, kept until its width or that room is another. */
internal class BesideText private constructor(
  private val flow: TextFlow
) {
  private var last: Pair<Double, PlacedText>? = null

  var free: FreeRoom? = null
    set(value) {
      field = value
      last = null
    }

  /** The text as it is now in a box this wide, null when all of the width is free. */
  fun at(width: Double): PlacedText? {
    val room = free ?: return null
    last?.takeIf { it.first == width }?.let { return it.second }
    return flow.beside(width, room).also { last = width to it }
  }

  fun heightIn(
    width: Double,
    room: FreeRoom
  ): Double = (at(width).takeIf { room === free } ?: flow.beside(width, room)).height

  companion object {
    /** Null when its lines run down or do not wrap, or a letter that spans several of them is beside them already. */
    fun of(
      source: TextSource,
      flow: TextFlow,
      initial: Initial?
    ): BesideText? {
      val style = source.style.text
      val isWrapped = style.lines.isWrapping && style.lines.fit == null && source.text.isNotEmpty()
      val isPlain = style.writing == null && initial == null
      return BesideText(flow).takeIf { isWrapped && isPlain }
    }
  }
}
