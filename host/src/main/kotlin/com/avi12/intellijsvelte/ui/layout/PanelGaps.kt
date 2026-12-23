package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.length.Length

/** The space between rows, in pixels; a share is of the panel's height, and nothing while that is not known. */
internal fun Style.rowGapIn(height: Int?): Int = gapOf(box.rowGap, rowGap, height)

/** The space between columns, in pixels, a share being of the panel's width. */
internal fun Style.columnGapIn(width: Int?): Int = gapOf(box.columnGap, columnGap, width)

private fun gapOf(
  length: Length?,
  pixels: Int,
  room: Int?
): Int = length?.let { it.against(room) ?: 0 } ?: scaled(pixels)
