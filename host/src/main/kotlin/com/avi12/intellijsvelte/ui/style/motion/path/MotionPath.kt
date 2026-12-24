package com.avi12.intellijsvelte.ui.style.motion.path

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.box.BasicShape
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.length.Length

private const val RAY = "ray"
private const val AUTO = "auto"

/** How long a `ray()` is: to the nearest or the farthest side or corner of its box, or as far as it goes in it. */
internal enum class RayLength(
  val wireName: String
) {
  CLOSEST_SIDE("closest-side"),
  CLOSEST_CORNER("closest-corner"),
  FARTHEST_SIDE("farthest-side"),
  FARTHEST_CORNER("farthest-corner"),
  SIDES("sides")
}

/** What an element moves along. */
internal sealed interface Way {
  /** A straight line, [degrees] clockwise from up. */
  data class Ray(
    val degrees: Double,
    val length: RayLength,
    /** Whether the whole element stays within the length. */
    val isContained: Boolean,
    val from: Point?
  ) : Way

  /** The outline of a shape, or of the box itself. */
  data class Outline(
    val shape: BasicShape?
  ) : Way
}

/** `offset-rotate`: with the way, or by a fixed angle alone. */
internal data class WayTurn(
  val isAlong: Boolean = true,
  val degrees: Double = 0.0
)

/** Where a way starts that names no place of its own. */
internal sealed interface WayStart {
  /** `normal`: the middle of the box. */
  data object Middle : WayStart

  /** `auto`: where the element is. */
  data object Element : WayStart

  data class At(
    val point: Point
  ) : WayStart
}

/** `offset-path` and what goes with it: the way an element is on, in a box of the panel it is in. */
internal data class MotionPath(
  val way: Way,
  val area: BoxArea = BoxArea.BORDER,
  val distance: Length = Length.Linear(0.0),
  val turn: WayTurn = WayTurn(),
  /** The point of the element that is on the way, null for the origin of its transform. */
  val anchor: Point? = null,
  val start: WayStart = WayStart.Middle
) {
  companion object {
    fun of(style: JsonValue): MotionPath? {
      val path = style.member(StyleKey.OFFSET_PATH) as? JsonObject ?: return null
      val area = BoxArea.of(path.member("box"))
      return MotionPath(
        way = wayOf(path.member("shape")) ?: return null,
        area = area ?: BoxArea.BORDER,
        distance = Length.of(style.member(StyleKey.OFFSET_DISTANCE)) ?: Length.Linear(0.0),
        turn = turnOf(style.member(StyleKey.OFFSET_ROTATE)),
        anchor = (style.member(StyleKey.OFFSET_ANCHOR) as? JsonObject)?.let(Point::of),
        start = startOf(style.member(StyleKey.OFFSET_POSITION))
      )
    }

    // A shape an engine newer than this host writes is no way
    private fun wayOf(shape: JsonValue): Way? {
      val isRay = shape.member("kind").stringOrNull() == RAY
      return when {
        isRay -> rayOf(shape)
        shape == JsonNull -> Way.Outline(null)
        else -> BasicShape.of(shape)?.let(Way::Outline)
      }
    }

    private fun rayOf(shape: JsonValue): Way.Ray {
      val size = shape.member("size").stringOrNull()
      return Way.Ray(
        degrees = shape.member("degrees").doubleOrNull() ?: 0.0,
        length = RayLength.entries.firstOrNull { it.wireName == size } ?: RayLength.CLOSEST_SIDE,
        isContained = shape.member("isContained").booleanOrNull() ?: false,
        from = (shape.member("at") as? JsonObject)?.let(Point::of)
      )
    }

    private fun turnOf(turn: JsonValue): WayTurn =
      WayTurn(turn.member("isAlong").booleanOrNull() ?: true, turn.member("degrees").doubleOrNull() ?: 0.0)

    private fun startOf(start: JsonValue): WayStart {
      val isElement = start.stringOrNull() == AUTO
      val point = (start as? JsonObject)?.let { WayStart.At(Point.of(it)) }
      return WayStart.Element.takeIf { isElement } ?: point ?: WayStart.Middle
    }
  }
}
