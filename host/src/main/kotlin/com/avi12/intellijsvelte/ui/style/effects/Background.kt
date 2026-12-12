package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val AUTO = "auto"

internal enum class Tiling(
  val wireName: String,
  val isAcross: Boolean,
  val isDown: Boolean
) {
  BOTH("repeat", true, true),
  ACROSS("repeat-x", true, false),
  DOWN("repeat-y", false, true),
  ONCE("no-repeat", false, false)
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
    fun parse(text: String?): BackgroundSize {
      val words = text?.split(' ').orEmpty()
      return when (words.firstOrNull()) {
        "cover" -> Cover
        "contain" -> Contain
        else -> Sides(side(words.getOrNull(0)), side(words.getOrNull(1)))
      }
    }

    private fun side(word: String?): Measure? = word?.takeIf { it != AUTO }?.let(Measure::parse)
  }
}

/** One layer of `background-image` with how it is sized, placed and tiled. */
internal data class BackgroundLayer(
  val image: BackgroundImage,
  val size: BackgroundSize,
  val position: Point,
  val tiling: Tiling
) {
  companion object {
    /** The layers, the first on top; the other lists repeat when they are shorter, as on the web. */
    fun parse(json: JsonValue): List<BackgroundLayer> {
      fun list(key: String) = json.member(key).itemsOrEmpty().map { it.stringOrNull() }

      val sizes = list(StyleKey.BACKGROUND_SIZE)
      val positions = list(StyleKey.BACKGROUND_POSITION)
      val repeats = list(StyleKey.BACKGROUND_REPEAT)

      fun <T> at(
        values: List<T>,
        index: Int
      ): T? = values.getOrNull(index % maxOf(1, values.size))

      return json.member(StyleKey.BACKGROUND_IMAGE).itemsOrEmpty().mapIndexedNotNull { index, written ->
        val image = BackgroundImage.of(written) ?: return@mapIndexedNotNull null
        val repeat = at(repeats, index)
        BackgroundLayer(
          image = image,
          size = BackgroundSize.parse(at(sizes, index)),
          position = Point.parse(at(positions, index), Point.TOP_LEFT),
          tiling = Tiling.entries.firstOrNull { it.wireName == repeat } ?: Tiling.BOTH
        )
      }
    }
  }
}
