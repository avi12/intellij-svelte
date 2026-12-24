package com.avi12.intellijsvelte.ui.interaction.resize

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.style.Resizing
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleKey
import java.awt.Dimension
import java.awt.Point

/** The least an element is dragged to: the grip stays in reach. */
private const val LEAST = 16

/** The size the user dragged an element to, in CSS pixels; null on an axis the user left alone. */
internal data class UserSize(
  val width: Int? = null,
  val height: Int? = null
) {
  /** The `style` attribute with this size in place of its own, as the web writes a dragged size into it. */
  fun over(style: JsonValue): JsonValue {
    val sides =
      listOfNotNull(
        width?.let { StyleKey.WIDTH to it.toJson() },
        height?.let { StyleKey.HEIGHT to it.toJson() }
      )
    if (sides.isEmpty()) {
      return style
    }
    val own = (style as? JsonObject)?.members.orEmpty()
    val kept = own.filterKeys { it != StyleKey.WIDTH_PERCENT || width == null }
    return JsonObject(kept + sides)
  }

  /** This size once the pointer went [moved] from where it pressed on an element of the size [from]. */
  fun dragged(
    from: Dimension,
    moved: Point,
    ways: Resizing,
    style: Style
  ): UserSize {
    val nextWidth = (from.width + moved.x).within(style.minWidth, style.maxWidth)
    val nextHeight = (from.height + moved.y).within(style.minHeight, style.maxHeight)
    return UserSize(
      nextWidth.takeIf { ways.isAcross } ?: width,
      nextHeight.takeIf { ways.isDown } ?: height
    )
  }

  private fun Int.within(
    least: Int?,
    most: Int?
  ) = coerceAtMost(most ?: Int.MAX_VALUE).coerceAtLeast(least ?: LEAST)
}
