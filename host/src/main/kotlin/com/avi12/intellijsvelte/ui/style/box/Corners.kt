package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.Measure
import com.avi12.intellijsvelte.ui.style.effects.Point

/** The number of `superellipse()` that is a quarter of an ellipse; 0 is straight, below it the curve bends inward. */
internal const val ROUND_CORNER = 1.0

/** How far one corner is cut, across and down, and along what curve. */
internal data class Corner(
  val x: Measure = Measure.ZERO,
  val y: Measure = Measure.ZERO,
  val shape: Double = ROUND_CORNER
) {
  val isSquare: Boolean
    get() = x == Measure.ZERO || y == Measure.ZERO
}

/** The corners of a box, clockwise from the top left. */
internal data class Corners(
  val topLeft: Corner = Corner(),
  val topRight: Corner = Corner(),
  val bottomRight: Corner = Corner(),
  val bottomLeft: Corner = Corner()
) {
  val isSquare: Boolean
    get() = listOf(topLeft, topRight, bottomRight, bottomLeft).all { it.isSquare }

  companion object {
    fun uniform(pixels: Double): Corners {
      val radius = Measure(pixels, isShare = false)
      val corner = Corner(radius, radius)
      return Corners(corner, corner, corner, corner)
    }

    fun parse(json: JsonValue): Corners {
      val whole = Measure(json.member(StyleKey.BORDER_RADIUS).doubleOrNull() ?: 0.0, isShare = false)

      fun corner(
        radiusKey: String,
        shapeKey: String
      ): Corner {
        val own = (json.member(radiusKey) as? JsonObject)?.let { Point.of(it, Point.TOP_LEFT) }
        return Corner(own?.x ?: whole, own?.y ?: whole, json.member(shapeKey).doubleOrNull() ?: ROUND_CORNER)
      }

      return Corners(
        corner(StyleKey.BORDER_TOP_LEFT_RADIUS, StyleKey.CORNER_TOP_LEFT_SHAPE),
        corner(StyleKey.BORDER_TOP_RIGHT_RADIUS, StyleKey.CORNER_TOP_RIGHT_SHAPE),
        corner(StyleKey.BORDER_BOTTOM_RIGHT_RADIUS, StyleKey.CORNER_BOTTOM_RIGHT_SHAPE),
        corner(StyleKey.BORDER_BOTTOM_LEFT_RADIUS, StyleKey.CORNER_BOTTOM_LEFT_SHAPE)
      )
    }

    /** The four corners `inset(... round ...)` lists. */
    fun of(points: List<JsonValue>): Corners {
      val corners = points.map { Point.of(it, Point.TOP_LEFT) }.map { Corner(it.x, it.y) }
      val isWhole = corners.size == SIDES
      if (!isWhole) {
        return Corners()
      }
      return Corners(corners[0], corners[1], corners[2], corners[SIDES - 1])
    }

    private const val SIDES = 4
  }
}
