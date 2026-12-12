package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.util.Base64
import javax.imageio.ImageIO

private const val PERCENT = 100.0
private const val SVG_PREFIX = "data:image/svg+xml"
private const val CORNER_SIDES = 2

/** A length in CSS pixels, or a share (0 to 1) of what it is measured against. */
internal data class Measure(
  val amount: Double,
  val isShare: Boolean
) {
  /** The length in pixels, [scale] being the size of a CSS pixel. */
  fun of(
    whole: Double,
    scale: Double
  ): Double = amount * (whole.takeIf { isShare } ?: scale)

  companion object {
    val ZERO = Measure(0.0, isShare = false)
    val HALF = Measure(0.5, isShare = true)

    /** `12` is pixels, `50%` a share. */
    fun parse(text: String?): Measure? {
      val isShare = text?.endsWith('%') == true
      val number = text?.removeSuffix("%")?.toDoubleOrNull() ?: return null
      return Measure(number / PERCENT, true).takeIf { isShare } ?: Measure(number, false)
    }

    /** `{amount, isShare}`, as the style engine writes it. */
    fun of(json: JsonValue): Measure? {
      val amount = json.member("amount").doubleOrNull() ?: return null
      return Measure(amount, json.member("isShare").booleanOrNull() ?: false)
    }
  }
}

/** A point of a box, as `x y`. */
internal data class Point(
  val x: Measure,
  val y: Measure
) {
  companion object {
    val TOP_LEFT = Point(Measure.ZERO, Measure.ZERO)
    val CENTER = Point(Measure.HALF, Measure.HALF)

    /** `{x, y}`, the center when it is not written. */
    fun of(json: JsonValue): Point =
      Point(Measure.of(json.member("x")) ?: Measure.HALF, Measure.of(json.member("y")) ?: Measure.HALF)

    fun parse(
      text: String?,
      fallback: Point
    ): Point {
      val (x, y) = text?.split(' ')?.takeIf { it.size == 2 } ?: return fallback
      return Point(Measure.parse(x) ?: fallback.x, Measure.parse(y) ?: fallback.y)
    }
  }
}

/** A color of a gradient; a null position is spaced between its neighbors. */
internal data class ColorStop(
  val color: Int,
  val position: Measure?
) {
  companion object {
    /** `{color, position}`, the color as ARGB and the position null when it is spaced between its neighbors. */
    fun of(json: JsonValue): ColorStop? {
      val color = json.member("color").intOrNull() ?: return null
      return ColorStop(color, Measure.of(json.member("position")))
    }
  }
}

internal enum class RadialExtent(
  val wireName: String,
  val isFarthest: Boolean,
  val isCorner: Boolean
) {
  CLOSEST_SIDE("closest-side", false, false),
  CLOSEST_CORNER("closest-corner", false, true),
  FARTHEST_SIDE("farthest-side", true, false),
  FARTHEST_CORNER("farthest-corner", true, true)
}

internal sealed interface BackgroundImage {
  /** Toward [angle] in degrees clockwise from up, or toward the corner [corner] points at (-1, 0 or 1 each). */
  data class Linear(
    val angle: Double,
    val corner: Pair<Int, Int>?,
    val stops: List<ColorStop>,
    val isRepeating: Boolean
  ) : BackgroundImage

  /** Written [radii] win over the [extent]. */
  data class Radial(
    val isCircle: Boolean,
    val extent: RadialExtent,
    val radii: List<Measure>,
    val center: Point,
    val stops: List<ColorStop>,
    val isRepeating: Boolean
  ) : BackgroundImage

  data class Conic(
    val from: Double,
    val center: Point,
    val stops: List<ColorStop>,
    val isRepeating: Boolean
  ) : BackgroundImage

  /** A picture from a base64 `data:` URI, decoded when first painted; an SVG is drawn at its own size. */
  data class Picture(
    val uri: String
  ) : BackgroundImage {
    private val decoded by lazy {
      runCatching {
        val bytes = Base64.getDecoder().decode(uri.substringAfter(','))
        decode(bytes, isVector = uri.startsWith(SVG_PREFIX))
      }
    }

    /** Null when the data does not decode to a picture. */
    fun bitmap(): BufferedImage? = decoded.getOrNull()

    private fun decode(
      bytes: ByteArray,
      isVector: Boolean
    ): BufferedImage? {
      if (isVector) {
        return SvgBitmap.draw(bytes)
      }
      return ImageIO.read(ByteArrayInputStream(bytes))
    }
  }

  companion object {
    /** One layer as the style engine writes it, by its `kind`; `null` (`none`) and anything unknown is null. */
    fun of(json: JsonValue): BackgroundImage? {
      val stops = json.member("stops").itemsOrEmpty().mapNotNull(ColorStop::of)
      val isRepeating = json.member("isRepeating").booleanOrNull() ?: false
      return when (json.member("kind").stringOrNull()) {
        "linear" -> linear(json, stops, isRepeating)
        "radial" -> radial(json, stops, isRepeating)
        "conic" -> Conic(json.member("from").doubleOrNull() ?: 0.0, Point.of(json.member("center")), stops, isRepeating)
        "url" -> json.member("uri").stringOrNull()?.let(::Picture)
        else -> null
      }
    }

    private fun linear(
      json: JsonValue,
      stops: List<ColorStop>,
      isRepeating: Boolean
    ): Linear {
      val sides = json.member("corner").itemsOrEmpty().mapNotNull { it.intOrNull() }
      val corner = sides.takeIf { it.size == CORNER_SIDES }?.let { it[0] to it[1] }
      return Linear(json.member("angle").doubleOrNull() ?: 0.0, corner, stops, isRepeating)
    }

    private fun radial(
      json: JsonValue,
      stops: List<ColorStop>,
      isRepeating: Boolean
    ): Radial {
      val extent = json.member("extent").stringOrNull()
      return Radial(
        isCircle = json.member("isCircle").booleanOrNull() ?: false,
        extent = RadialExtent.entries.firstOrNull { it.wireName == extent } ?: RadialExtent.FARTHEST_CORNER,
        radii = json.member("radii").itemsOrEmpty().mapNotNull(Measure::of),
        center = Point.of(json.member("center")),
        stops = stops,
        isRepeating = isRepeating
      )
    }
  }
}
