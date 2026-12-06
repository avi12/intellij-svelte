package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import java.awt.Color

private const val CHANNEL = 0xFF
private const val RED_SHIFT = 24
private const val GREEN_SHIFT = 16
private const val BLUE_SHIFT = 8

/** A `0xRRGGBBAA` number of the plugin as a color. */
internal fun colorOf(packed: Long): Color =
  Color(
    (packed shr RED_SHIFT).toInt() and CHANNEL,
    (packed shr GREEN_SHIFT).toInt() and CHANNEL,
    (packed shr BLUE_SHIFT).toInt() and CHANNEL,
    packed.toInt() and CHANNEL
  )
