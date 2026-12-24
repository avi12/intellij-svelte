package com.avi12.intellijsvelte.ui.text

import java.awt.Color
import java.awt.Graphics2D

/** A text the host draws: how large it is at a width, and how it is painted. All in the pixels of its component. */
internal interface DrawnText {
  val naturalWidth: Double
  val naturalHeight: Double

  /** The least width at which nothing runs past the end of a line. */
  val narrowestWidth: Double

  /** Whether it runs down or up. */
  val isVertical: Boolean

  /** Whether it takes all the width its component has, however short it is. */
  val isFilling: Boolean

  /** How tall the text is in a box this wide. */
  fun heightAt(width: Double): Double

  /** How wide a text that runs down is in a box this tall; null for one that runs across. */
  fun widthAt(height: Double): Double?

  /** How far the baseline of the first or the last line is below the top; null for a text that runs down. */
  fun baselineAt(
    width: Double,
    isLast: Boolean
  ): Double?

  /** Whether some of it is not shown in a box this wide. */
  fun isCutAt(width: Double): Boolean

  /** Draws the text into a box of this size, its top left at the origin. */
  fun paint(
    g: Graphics2D,
    width: Double,
    height: Double,
    color: Color
  )
}
