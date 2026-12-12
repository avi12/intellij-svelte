package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.ui.style.effects.ColorFilterKind
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.Shadow

private const val NO_COLOR = 0
private val ONE_BY_DEFAULT =
  setOf(ColorFilterKind.BRIGHTNESS, ColorFilterKind.CONTRAST, ColorFilterKind.OPACITY, ColorFilterKind.SATURATE)

/** Between two `filter` lists, as [Interpolation] does between transforms. */
internal object FilterInterpolation {
  fun filters(
    from: List<Filter>,
    to: List<Filter>,
    share: Double
  ): List<Filter>? =
    List(maxOf(from.size, to.size)) { index ->
      val start = from.getOrNull(index) ?: identity(to[index])
      val end = to.getOrNull(index) ?: identity(from[index])
      filter(start, end, share) ?: return null
    }

  private fun identity(filter: Filter): Filter =
    when (filter) {
      is Filter.Colored -> Filter.Colored(filter.kind, 1.0.takeIf { filter.kind in ONE_BY_DEFAULT } ?: 0.0)
      is Filter.Blurred -> Filter.Blurred(0.0)
      is Filter.DropShadow -> Filter.DropShadow(Shadow(0.0, 0.0, 0.0, 0.0, NO_COLOR, isInset = false))
    }

  private fun filter(
    from: Filter,
    to: Filter,
    share: Double
  ): Filter? =
    when (from) {
      is Filter.Colored -> {
        (to as? Filter.Colored)?.takeIf { it.kind == from.kind }?.let {
          Filter.Colored(from.kind, Interpolation.number(from.amount, it.amount, share).coerceAtLeast(0.0))
        }
      }

      is Filter.Blurred -> {
        (to as? Filter.Blurred)?.let {
          Filter.Blurred(Interpolation.number(from.radius, it.radius, share).coerceAtLeast(0.0))
        }
      }

      is Filter.DropShadow -> {
        (to as? Filter.DropShadow)?.let { Filter.DropShadow(shadow(from.shadow, it.shadow, share)) }
      }
    }

  private fun shadow(
    from: Shadow,
    to: Shadow,
    share: Double
  ): Shadow {
    // A null color is the text color, which only the painter knows
    val start = from.color
    val end = to.color
    val isStartEndSet = start != null && end != null
    val color =
      if (isStartEndSet) {
        Channel.COLOR.blend(start, end, share)
      } else {
        end.takeIf { share >= HALF_WAY } ?: start
      }
    return Shadow(
      x = Interpolation.number(from.x, to.x, share),
      y = Interpolation.number(from.y, to.y, share),
      blur = Interpolation.number(from.blur, to.blur, share).coerceAtLeast(0.0),
      spread = Interpolation.number(from.spread, to.spread, share),
      color = color,
      isInset = to.isInset
    )
  }
}
