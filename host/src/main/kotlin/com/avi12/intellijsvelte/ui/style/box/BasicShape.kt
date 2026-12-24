package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.effects.Measure
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.RadialExtent

/** One command of an outline: every point is one of the box, every curve has its own control points. */
internal sealed interface PathCommand {
  data class Move(
    val to: Point
  ) : PathCommand

  data class Line(
    val to: Point
  ) : PathCommand

  /** A curve with one control point or two. */
  data class Curve(
    val controls: List<Point>,
    val to: Point
  ) : PathCommand

  data class Arc(
    val radii: Point,
    val rotation: Double,
    val isLarge: Boolean,
    val isClockwise: Boolean,
    val to: Point
  ) : PathCommand

  data object Close : PathCommand

  companion object {
    fun of(json: JsonValue): PathCommand? {
      val to = Point.of(json.member("to"), Point.TOP_LEFT)
      return when (json.member("op").stringOrNull()) {
        "move" -> Move(to)
        "line" -> Line(to)
        "quadratic", "cubic" -> Curve(json.member("controls").itemsOrEmpty().map { Point.of(it, Point.TOP_LEFT) }, to)
        "arc" -> arc(json, to)
        "close" -> Close
        else -> null
      }
    }

    private fun arc(
      json: JsonValue,
      to: Point
    ) = Arc(
      radii = Point.of(json.member("radii"), Point.TOP_LEFT),
      rotation = json.member("rotation").doubleOrNull() ?: 0.0,
      isLarge = json.member("isLarge").booleanOrNull() ?: false,
      isClockwise = json.member("isClockwise").booleanOrNull() ?: false,
      to = to
    )
  }
}

/** How far a circle or an ellipse reaches: a length, or the side or corner it reaches to. */
internal sealed interface Reach {
  data class Length(
    val length: Measure
  ) : Reach

  data class To(
    val extent: RadialExtent
  ) : Reach

  companion object {
    fun of(json: JsonValue): Reach {
      val name = json.stringOrNull()
      val extent = RadialExtent.entries.firstOrNull { it.wireName == name }
      return extent?.let(::To) ?: Measure.of(json)?.let(::Length) ?: To(RadialExtent.CLOSEST_SIDE)
    }
  }
}

/** The shapes of CSS: `inset()`, `circle()`, `polygon()`, `path()` and the others. */
internal sealed interface BasicShape {
  /** How far each side is inside the box. */
  data class Inset(
    val top: Measure,
    val right: Measure,
    val bottom: Measure,
    val left: Measure,
    val corners: Corners = Corners()
  ) : BasicShape

  data class Circle(
    val radius: Reach,
    val center: Point
  ) : BasicShape

  data class Ellipse(
    val across: Reach,
    val down: Reach,
    val center: Point
  ) : BasicShape

  data class Polygon(
    val points: List<Point>,
    val isEvenOdd: Boolean = false,
    /** The radius its corners are rounded by, in CSS pixels. */
    val round: Double = 0.0
  ) : BasicShape

  data class Path(
    val commands: List<PathCommand>,
    val isEvenOdd: Boolean = false
  ) : BasicShape

  companion object {
    /** A shape as the style engine writes it, by its `kind`. */
    fun of(json: JsonValue): BasicShape? {
      val isEvenOdd = json.member("isEvenOdd").booleanOrNull() ?: false
      return when (json.member("kind").stringOrNull()) {
        "inset" -> {
          inset(json)
        }

        "circle" -> {
          Circle(radii(json).first(), Point.of(json.member("center")))
        }

        "ellipse" -> {
          Ellipse(radii(json).first(), radii(json).last(), Point.of(json.member("center")))
        }

        "polygon" -> {
          val points = json.member("points").itemsOrEmpty().map { Point.of(it, Point.TOP_LEFT) }
          Polygon(points, isEvenOdd, json.member("round").doubleOrNull() ?: 0.0)
        }

        "path" -> {
          Path(json.member("commands").itemsOrEmpty().mapNotNull(PathCommand::of), isEvenOdd)
        }

        else -> {
          null
        }
      }
    }

    private fun radii(json: JsonValue) =
      json
        .member("radii")
        .itemsOrEmpty()
        .ifEmpty { listOf(json) }
        .map(Reach::of)

    private fun inset(json: JsonValue): Inset {
      fun side(name: String) = Measure.of(json.member(name)) ?: Measure.ZERO
      return Inset(
        side("top"),
        side("right"),
        side("bottom"),
        side("left"),
        Corners.of(json.member("corners").itemsOrEmpty())
      )
    }
  }
}

/** The boxes of an element that something can be placed in, measured against or cut to. */
internal enum class BoxArea(
  vararg val wireNames: String
) {
  BORDER("border-box", "stroke-box", "view-box"),
  PADDING("padding-box"),
  CONTENT("content-box", "fill-box"),
  MARGIN("margin-box"),
  HALF_BORDER("half-border-box"),

  /** The letters of the element. */
  TEXT("text"),

  /** The border alone, less what is inside it. */
  BORDER_LINE("border-area"),

  /** No box at all: as far as there is anything. */
  NONE("no-clip");

  companion object {
    fun of(json: JsonValue): BoxArea? {
      val name = json.stringOrNull()
      return entries.firstOrNull { name in it.wireNames }
    }
  }
}

/** A shape and the box it is measured in; with no shape, the box itself is the outline. */
internal data class ShapeInBox(
  val shape: BasicShape?,
  val area: BoxArea = BoxArea.BORDER
) {
  companion object {
    fun of(
      json: JsonValue,
      fallback: BoxArea = BoxArea.BORDER
    ): ShapeInBox? {
      val shape = BasicShape.of(json.member("shape"))
      val area = BoxArea.of(json.member("box"))
      val isWritten = shape != null || area != null
      return ShapeInBox(shape, area ?: fallback).takeIf { isWritten }
    }
  }
}
