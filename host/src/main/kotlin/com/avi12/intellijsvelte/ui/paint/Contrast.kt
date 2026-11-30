package com.avi12.intellijsvelte.ui.paint

private const val RED_WEIGHT = 0.299
private const val GREEN_WEIGHT = 0.587
private const val BLUE_WEIGHT = 0.114
private const val LIGHT_FROM = 150.0
private const val BYTE_MASK = 0xFF
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8
private const val BLACK = 0xFF000000.toInt()
private const val WHITE = 0xFFFFFFFF.toInt()

/** Black or white, whichever reads on [background] (ARGB); used where the stylesheet gives a fill but no text color. */
internal fun readableOn(background: Int): Int {
  val red = (background shr RED_SHIFT) and BYTE_MASK
  val green = (background shr GREEN_SHIFT) and BYTE_MASK
  val blue = background and BYTE_MASK
  val brightness = RED_WEIGHT * red + GREEN_WEIGHT * green + BLUE_WEIGHT * blue
  val isLight = brightness >= LIGHT_FROM
  if (isLight) {
    return BLACK
  }
  return WHITE
}
