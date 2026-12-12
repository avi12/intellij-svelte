package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.ui.style.Style
import java.awt.image.BufferedImage
import java.io.ByteArrayInputStream
import java.util.Base64
import javax.imageio.ImageIO

private const val PERCENT = 100.0
private const val SVG_PREFIX = "data:image/svg+xml"
private const val RADIAL_WORDS = 5
private const val CONIC_WORDS = 4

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
    /** `#rrggbb@50%`, `#rrggbb@-`. */
    fun parse(text: String): ColorStop? {
      val color = Style.parseColor(text.substringBefore('@')) ?: return null
      return ColorStop(color, Measure.parse(text.substringAfter('@')))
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
    /** One layer as the style engine writes it; `none` and anything unknown is null. */
    fun parse(text: String?): BackgroundImage? {
      val words = text?.split(' ') ?: return null
      val rest = words.drop(1)
      return when (words.first()) {
        "linear" -> linear(rest)
        "radial" -> radial(rest)
        "conic" -> conic(rest)
        "url" -> Picture(text.substringAfter(' '))
        else -> null
      }
    }

    // `<direction> <repeats> <stop>...`
    private fun linear(words: List<String>): Linear? {
      val direction = words.getOrNull(0) ?: return null
      val sides = direction.removePrefix("to:").split(',').mapNotNull(String::toIntOrNull)
      val corner = sides.takeIf { direction.startsWith("to:") && it.size == 2 }?.let { it[0] to it[1] }
      val angle = direction.toDoubleOrNull() ?: 0.0
      return Linear(angle, corner, stops(words.drop(2)) ?: return null, words.getOrNull(1) == "1")
    }

    // `<shape> <extent> <x> <y> <repeats> <stop>...`
    private fun radial(words: List<String>): Radial? {
      val head = words.takeIf { it.size > RADIAL_WORDS } ?: return null
      val (shape, extent) = head
      val (x, y, repeats) = head.drop(2)
      val radii = extent.removePrefix("r:").split(',').mapNotNull(Measure::parse)
      return Radial(
        isCircle = shape == "circle",
        extent = RadialExtent.entries.firstOrNull { it.wireName == extent } ?: RadialExtent.FARTHEST_CORNER,
        radii = radii.takeIf { extent.startsWith("r:") }.orEmpty(),
        center = Point.parse("$x $y", Point.CENTER),
        stops = stops(words.drop(RADIAL_WORDS)) ?: return null,
        isRepeating = repeats == "1"
      )
    }

    // `<from> <x> <y> <repeats> <stop>...`
    private fun conic(words: List<String>): Conic? {
      val head = words.takeIf { it.size > CONIC_WORDS } ?: return null
      val from = head.first()
      val (x, y, repeats) = head.drop(1)
      return Conic(
        from = from.toDoubleOrNull() ?: 0.0,
        center = Point.parse("$x $y", Point.CENTER),
        stops = stops(words.drop(CONIC_WORDS)) ?: return null,
        isRepeating = repeats == "1"
      )
    }

    private fun stops(words: List<String>): List<ColorStop>? =
      words.mapNotNull(ColorStop::parse).takeIf { it.size >= 2 }
  }
}
