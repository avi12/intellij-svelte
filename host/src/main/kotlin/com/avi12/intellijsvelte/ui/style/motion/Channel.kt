package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import kotlin.math.roundToInt

private const val BYTE_MASK = 0xFF
private const val BYTES_IN_COLOR = 4
private const val BITS_IN_BYTE = 8

/** What kind of number a [Channel] moves, which decides how two values blend. */
internal enum class ChannelKind { LENGTH, COLOR, SHARE }

/** A share of one (`opacity`) moves in thousandths. */
internal const val SHARE_STEPS = 1000

/**
 * One thing of a [Style] that a transition or an animation can move: its key on the wire, how to read it and how to
 * write it back. Lengths are CSS pixels; a color is its ARGB bits.
 */
internal enum class Channel(
  val key: String,
  val kind: ChannelKind,
  val read: (Style) -> Int?,
  val write: (Style, Int) -> Style
) {
  WIDTH(StyleKey.WIDTH, ChannelKind.LENGTH, { it.width }, { style, value -> style.copy(width = value) }),
  HEIGHT(StyleKey.HEIGHT, ChannelKind.LENGTH, { it.height }, { style, value -> style.copy(height = value) }),
  MIN_WIDTH(StyleKey.MIN_WIDTH, ChannelKind.LENGTH, { it.minWidth }, { style, value -> style.copy(minWidth = value) }),
  MIN_HEIGHT(
    StyleKey.MIN_HEIGHT,
    ChannelKind.LENGTH,
    { it.minHeight },
    { style, value -> style.copy(minHeight = value) }
  ),
  MAX_WIDTH(StyleKey.MAX_WIDTH, ChannelKind.LENGTH, { it.maxWidth }, { style, value -> style.copy(maxWidth = value) }),
  MAX_HEIGHT(
    StyleKey.MAX_HEIGHT,
    ChannelKind.LENGTH,
    { it.maxHeight },
    { style, value -> style.copy(maxHeight = value) }
  ),
  MARGIN_TOP(
    StyleKey.MARGIN_TOP,
    ChannelKind.LENGTH,
    { it.margin.top },
    { style, value -> style.copy(margin = style.margin.copy(top = value)) }
  ),
  MARGIN_RIGHT(
    StyleKey.MARGIN_RIGHT,
    ChannelKind.LENGTH,
    { it.margin.right },
    { style, value -> style.copy(margin = style.margin.copy(right = value)) }
  ),
  MARGIN_BOTTOM(
    StyleKey.MARGIN_BOTTOM,
    ChannelKind.LENGTH,
    { it.margin.bottom },
    { style, value -> style.copy(margin = style.margin.copy(bottom = value)) }
  ),
  MARGIN_LEFT(
    StyleKey.MARGIN_LEFT,
    ChannelKind.LENGTH,
    { it.margin.left },
    { style, value -> style.copy(margin = style.margin.copy(left = value)) }
  ),
  PADDING_TOP(
    StyleKey.PADDING_TOP,
    ChannelKind.LENGTH,
    { it.padding.top },
    { style, value -> style.copy(padding = style.padding.copy(top = value)) }
  ),
  PADDING_RIGHT(
    StyleKey.PADDING_RIGHT,
    ChannelKind.LENGTH,
    { it.padding.right },
    { style, value -> style.copy(padding = style.padding.copy(right = value)) }
  ),
  PADDING_BOTTOM(
    StyleKey.PADDING_BOTTOM,
    ChannelKind.LENGTH,
    { it.padding.bottom },
    { style, value -> style.copy(padding = style.padding.copy(bottom = value)) }
  ),
  PADDING_LEFT(
    StyleKey.PADDING_LEFT,
    ChannelKind.LENGTH,
    { it.padding.left },
    { style, value -> style.copy(padding = style.padding.copy(left = value)) }
  ),
  FONT_SIZE(StyleKey.FONT_SIZE, ChannelKind.LENGTH, { it.fontSize }, { style, value -> style.copy(fontSize = value) }),
  COLOR(StyleKey.COLOR, ChannelKind.COLOR, { it.color }, { style, value -> style.copy(color = value) }),
  BACKGROUND_COLOR(
    StyleKey.BACKGROUND_COLOR,
    ChannelKind.COLOR,
    { it.backgroundColor },
    { style, value -> style.copy(backgroundColor = value) }
  ),
  OPACITY(
    StyleKey.OPACITY,
    ChannelKind.SHARE,
    { (it.effects.opacity * SHARE_STEPS).roundToInt() },
    { style, value -> style.copy(effects = style.effects.copy(opacity = value.toDouble() / SHARE_STEPS)) }
  );

  /** [from] to [to], [share] of the way (0 to 1; a curve may overshoot). */
  fun blend(
    from: Int,
    to: Int,
    share: Double
  ): Int =
    when (kind) {
      // A curve may overshoot, and a length is never under zero
      ChannelKind.LENGTH -> (from + (to - from) * share).roundToInt().coerceAtLeast(0)

      ChannelKind.SHARE -> (from + (to - from) * share).roundToInt().coerceIn(0, SHARE_STEPS)

      ChannelKind.COLOR -> blendColor(from, to, share)
    }

  companion object {
    private val byKey = entries.associateBy { it.key }

    fun of(key: String): Channel? = byKey[key]

    private fun blendColor(
      from: Int,
      to: Int,
      share: Double
    ): Int {
      var result = 0
      for (index in 0 until BYTES_IN_COLOR) {
        val shift = index * BITS_IN_BYTE
        val start = (from ushr shift) and BYTE_MASK
        val end = (to ushr shift) and BYTE_MASK
        val part = (start + (end - start) * share).roundToInt().coerceIn(0, BYTE_MASK)
        result = result or (part shl shift)
      }
      return result
    }
  }
}
