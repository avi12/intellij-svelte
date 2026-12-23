package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.intellij.ui.scale.JBUIScale
import kotlin.math.roundToInt

/** What an axis's keywords stand for: the room of the panel, and the least and the most the content asks for. */
internal class AxisContent(
  private val room: Int?,
  private val margins: Int,
  /** The padding and the border a set size leaves out. */
  private val edges: Int,
  private val least: () -> Int,
  private val natural: () -> Int
) {
  /** The length of the border box, or null when the layout decides or the panel is not known. */
  fun lengthOf(size: Size): Int? =
    when (size) {
      Size.Auto -> null
      Size.Content, Size.MaxContent -> natural()
      Size.MinContent -> least()
      Size.Stretch -> inside()?.coerceAtLeast(0)
      is Size.Fixed -> size.length.against(room)?.let { it.coerceAtLeast(0) + edges }
      is Size.FitContent -> fitted(size.limit)
      is Size.Calculated -> calculated(size)
    }

  private fun inside(): Int? = room?.let { it - margins }

  private fun fitted(limit: Length?): Int {
    val most = limit?.let { it.against(room) ?: Int.MAX_VALUE } ?: inside() ?: Int.MAX_VALUE
    return minOf(natural(), maxOf(least(), most))
  }

  private fun calculated(size: Size.Calculated): Int? {
    val basis = (lengthOf(size.basis) ?: natural()) - edges
    val own = LengthBasis(room?.toDouble(), devicePixel()) { call -> basis.toDouble().takeIf { call.name == SIZE } }
    return size.length.on(own)?.let { it.roundToInt().coerceAtLeast(0) + edges }
  }
}

private const val SIZE = "size"

/** CSS pixels as the IDE's scale draws them. */
internal fun scaled(pixels: Int): Int = JBUIScale.scale(pixels)

private fun devicePixel(): Double = JBUIScale.scale(1f).toDouble()

/** The length in whole device pixels, a percentage being of [box]; null when it needs a box that is not known. */
internal fun Length.against(box: Int?): Int? = on(LengthBasis(box?.toDouble(), devicePixel()))?.roundToInt()
