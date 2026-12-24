package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.box.BlendMode
import com.avi12.intellijsvelte.ui.style.box.BoxArea

private const val ACROSS_ONLY = "repeat-x"
private const val DOWN_ONLY = "repeat-y"

/** How a picture fills one direction of its box. */
internal enum class TileRule(
  val wireName: String
) {
  REPEAT("repeat"),
  ONCE("no-repeat"),

  /** Resized so a whole number of them fits. */
  ROUND("round"),

  /** Spread so a whole number of them fits. */
  SPACE("space");

  companion object {
    fun of(name: String?): TileRule = entries.firstOrNull { it.wireName == name } ?: REPEAT
  }
}

/** How a picture tiles, across and down. */
internal data class Tiling(
  val across: TileRule = TileRule.REPEAT,
  val down: TileRule = TileRule.REPEAT
) {
  companion object {
    fun of(written: String?): Tiling =
      when (written) {
        ACROSS_ONLY -> {
          Tiling(TileRule.REPEAT, TileRule.ONCE)
        }

        DOWN_ONLY -> {
          Tiling(TileRule.ONCE, TileRule.REPEAT)
        }

        else -> {
          val words = written.orEmpty().split(' ')
          Tiling(TileRule.of(words.first()), TileRule.of(words.last()))
        }
      }
  }
}

/** `background-size`: a keyword, or a width and a height where null is `auto`. */
internal sealed interface BackgroundSize {
  data object Cover : BackgroundSize

  data object Contain : BackgroundSize

  data class Sides(
    val width: Measure?,
    val height: Measure?
  ) : BackgroundSize

  companion object {
    fun of(json: JsonValue): BackgroundSize =
      when (json.member("kind").stringOrNull()) {
        "cover" -> Cover
        "contain" -> Contain
        else -> Sides(Measure.of(json.member("width")), Measure.of(json.member("height")))
      }
  }
}

/** `background-attachment`: what a picture stays with. */
internal enum class Attachment(
  val wireName: String
) {
  SCROLL("scroll"),
  LOCAL("local"),
  FIXED("fixed")
}

/** The lists of one property family; a shorter one repeats, as on the web. */
internal class LayerLists(
  private val json: JsonValue
) {
  fun at(
    key: String,
    index: Int
  ): JsonValue? {
    val values = json.member(key).itemsOrEmpty()
    return values.getOrNull(index % maxOf(1, values.size))
  }
}

/** One layer of `background-image` with how it is sized, placed, tiled, cut and mixed. */
internal data class BackgroundLayer(
  val image: BackgroundImage,
  val size: BackgroundSize,
  val position: Point,
  val tiling: Tiling,
  val origin: BoxArea = BoxArea.PADDING,
  val clip: BoxArea = BoxArea.BORDER,
  val attachment: Attachment = Attachment.SCROLL,
  val blend: BlendMode = BlendMode.NORMAL
) {
  companion object {
    /** The layers, the first on top. */
    fun parse(json: JsonValue): List<BackgroundLayer> {
      val lists = LayerLists(json)
      return json.member(StyleKey.BACKGROUND_IMAGE).itemsOrEmpty().mapIndexedNotNull { index, written ->
        val image = BackgroundImage.of(written) ?: return@mapIndexedNotNull null
        val place =
          lists.at(StyleKey.BACKGROUND_POSITION, index)?.let { Point.of(it, Point.TOP_LEFT) } ?: Point.TOP_LEFT
        val attached = lists.at(StyleKey.BACKGROUND_ATTACHMENT, index)?.stringOrNull()
        BackgroundLayer(
          image = image,
          size = lists.at(StyleKey.BACKGROUND_SIZE, index)?.let(BackgroundSize::of) ?: BackgroundSize.Sides(null, null),
          position =
            Point(
              lists.at(StyleKey.BACKGROUND_POSITION_X, index)?.let(Measure::of) ?: place.x,
              lists.at(StyleKey.BACKGROUND_POSITION_Y, index)?.let(Measure::of) ?: place.y
            ),
          tiling = Tiling.of(lists.at(StyleKey.BACKGROUND_REPEAT, index)?.stringOrNull()),
          origin = lists.at(StyleKey.BACKGROUND_ORIGIN, index)?.let(BoxArea::of) ?: BoxArea.PADDING,
          clip = lists.at(StyleKey.BACKGROUND_CLIP, index)?.let(BoxArea::of) ?: BoxArea.BORDER,
          attachment = Attachment.entries.firstOrNull { it.wireName == attached } ?: Attachment.SCROLL,
          blend = BlendMode.of(lists.at(StyleKey.BACKGROUND_BLEND_MODE, index)?.stringOrNull())
        )
      }
    }

    /** What the color is cut to: the box of the last layer, which it lies under. */
    fun colorClip(json: JsonValue): BoxArea {
      val layers = json.member(StyleKey.BACKGROUND_IMAGE).itemsOrEmpty().size
      return LayerLists(json).at(StyleKey.BACKGROUND_CLIP, maxOf(0, layers - 1))?.let(BoxArea::of) ?: BoxArea.BORDER
    }
  }
}
