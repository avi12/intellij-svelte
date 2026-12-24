package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.media.MediaKind
import com.avi12.intellijsvelte.media.OrientedPicture
import com.avi12.intellijsvelte.media.PhotoOrientation
import com.avi12.intellijsvelte.media.RasterImages
import java.awt.image.BufferedImage
import java.util.Base64

private const val SVG_PREFIX = "data:image/svg+xml"
private const val CORNER_SIDES = 2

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

  /** A picture from a base64 `data:` URI, decoded when first painted; an SVG is drawn at the size it is shown. */
  data class Picture(
    val uri: String
  ) : BackgroundImage {
    private val bytes by lazy { runCatching { Base64.getDecoder().decode(uri.substringAfter(',')) }.getOrNull() }
    private val isSvg by lazy { uri.startsWith(SVG_PREFIX) || bytes?.let(RasterImages::kindOf) == MediaKind.SVG }

    /** The picture when it is an SVG, which has no pixels of its own. */
    val vector by lazy { bytes?.takeIf { isSvg }?.let { runCatching { SvgPicture.of(it) }.getOrNull() } }
    private val photo by lazy {
      val stored = bytes?.takeIf { !isSvg }?.let { runCatching { RasterImages.read(it) }.getOrNull() }
      stored?.let { OrientedPicture(it, bytes?.let(PhotoOrientation::of) ?: PhotoOrientation.UPRIGHT) }
    }

    /** The pixels of the picture, those of an SVG at its own size; null when the data does not decode to one. */
    fun bitmap(isOriented: Boolean = true): BufferedImage? =
      vector?.at() ?: photo?.let { shot -> shot.upright.takeIf { isOriented } ?: shot.stored }
  }

  /** One color everywhere, a part of a `cross-fade()`. */
  data class Plain(
    val color: Int
  ) : BackgroundImage

  /** `image-set()`: the same picture for screens of several densities. */
  data class Choice(
    val options: List<Option>
  ) : BackgroundImage {
    data class Option(
      val image: BackgroundImage,
      val density: Double
    )

    /** The one with enough pixels for a screen of [scale] device pixels to a CSS pixel, the sharpest when none has. */
    fun pick(scale: Double): Option? =
      options.filter { it.density >= scale }.minByOrNull { it.density } ?: options.maxByOrNull { it.density }
  }

  /** `cross-fade()`: several pictures over each other, each showing its share. */
  data class Mixed(
    val parts: List<Pair<BackgroundImage, Double>>
  ) : BackgroundImage

  /** `filter()`: a picture with its colors changed. */
  data class Changed(
    val image: BackgroundImage,
    val filters: List<Filter>
  ) : BackgroundImage

  companion object {
    /** One layer as the style engine writes it, by its `kind`; `null` (`none`) and anything unknown is null. */
    fun of(json: JsonValue): BackgroundImage? {
      val stops = json.member("stops").itemsOrEmpty().map(ColorStop::of)
      val isRepeating = json.member("isRepeating").booleanOrNull() ?: false
      return when (json.member("kind").stringOrNull()) {
        "linear" -> linear(json, stops, isRepeating)
        "radial" -> radial(json, stops, isRepeating)
        "conic" -> Conic(json.member("from").doubleOrNull() ?: 0.0, Point.of(json.member("center")), stops, isRepeating)
        "url" -> json.member("uri").stringOrNull()?.let(::Picture)
        "color" -> json.member("color").intOrNull()?.let(::Plain)
        "image-set" -> choice(json)
        "cross-fade" -> mixed(json)
        "filter" -> changed(json)
        else -> null
      }
    }

    private fun choice(json: JsonValue) =
      Choice(
        json.member("options").itemsOrEmpty().mapNotNull { option ->
          of(option.member("image"))?.let { Choice.Option(it, option.member("resolution").doubleOrNull() ?: 1.0) }
        }
      )

    private fun mixed(json: JsonValue) =
      Mixed(
        json.member("parts").itemsOrEmpty().mapNotNull { part ->
          of(part.member("image"))?.let { it to (part.member("share").doubleOrNull() ?: 0.0) }
        }
      )

    private fun changed(json: JsonValue): Changed? {
      val filters = json.member("filters").itemsOrEmpty().mapNotNull(Filter::of)
      return of(json.member("image"))?.let { Changed(it, filters) }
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
