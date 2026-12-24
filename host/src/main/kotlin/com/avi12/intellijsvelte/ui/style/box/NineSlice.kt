package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.Measure

private const val LUMINANCE = "luminance"

/** How the edge of a border picture fills its side. */
internal enum class EdgeRepeat(
  val wireName: String
) {
  STRETCH("stretch"),
  REPEAT("repeat"),
  ROUND("round"),
  SPACE("space");

  companion object {
    fun of(json: JsonValue?): EdgeRepeat? {
      val name = json?.stringOrNull()
      return entries.firstOrNull { it.wireName == name }
    }
  }
}

/** A length, or so many times the border's own width. */
internal sealed interface EdgeWidth {
  data class Length(
    val length: Measure
  ) : EdgeWidth

  data class Times(
    val factor: Double
  ) : EdgeWidth

  companion object {
    fun of(json: JsonValue): EdgeWidth? {
      val times = json.member("times").doubleOrNull()
      return times?.let(::Times) ?: Measure.of(json)?.let(::Length)
    }
  }
}

/** One value for each side. */
internal data class BySide<T>(
  val top: T,
  val right: T,
  val bottom: T,
  val left: T
) {
  fun <R> map(change: (T) -> R) = BySide(change(top), change(right), change(bottom), change(left))

  companion object {
    fun <T> all(value: T) = BySide(value, value, value, value)

    fun <T> of(
      json: JsonValue,
      read: (JsonValue) -> T
    ) = BySide(
      read(json.member("top")),
      read(json.member("right")),
      read(json.member("bottom")),
      read(json.member("left"))
    )
  }
}

/** `border-image` and `mask-border`: a picture cut in nine and drawn around a box. */
internal data class NineSlice(
  val image: BackgroundImage,
  val slice: BySide<Measure>,
  val isFilled: Boolean,
  /** Null is `auto`: as wide as the slice is by itself. */
  val width: BySide<EdgeWidth?>,
  val outset: BySide<EdgeWidth>,
  val across: EdgeRepeat,
  val down: EdgeRepeat,
  val isLuminance: Boolean = false
) {
  companion object {
    private val WHOLE = Measure(1.0, isShare = true)
    private val BORDER =
      Keys(
        source = StyleKey.BORDER_IMAGE_SOURCE,
        slice = StyleKey.BORDER_IMAGE_SLICE,
        width = StyleKey.BORDER_IMAGE_WIDTH,
        outset = StyleKey.BORDER_IMAGE_OUTSET,
        repeat = StyleKey.BORDER_IMAGE_REPEAT
      )
    private val MASK =
      Keys(
        source = StyleKey.MASK_BORDER_SOURCE,
        slice = StyleKey.MASK_BORDER_SLICE,
        width = StyleKey.MASK_BORDER_WIDTH,
        outset = StyleKey.MASK_BORDER_OUTSET,
        repeat = StyleKey.MASK_BORDER_REPEAT
      )

    private class Keys(
      val source: String,
      val slice: String,
      val width: String,
      val outset: String,
      val repeat: String
    )

    fun border(json: JsonValue): NineSlice? = read(json, BORDER, WHOLE, EdgeWidth.Times(1.0))

    fun mask(json: JsonValue): NineSlice? {
      val isLuminance = json.member(StyleKey.MASK_BORDER_MODE).stringOrNull() == LUMINANCE
      return read(json, MASK, Measure.ZERO, null)?.copy(isLuminance = isLuminance)
    }

    private fun read(
      json: JsonValue,
      keys: Keys,
      defaultSlice: Measure,
      defaultWidth: EdgeWidth?
    ): NineSlice? {
      val image = BackgroundImage.of(json.member(keys.source)) ?: return null
      val slice = json.member(keys.slice)
      val width = json.member(keys.width)
      val repeats = json.member(keys.repeat).itemsOrEmpty()
      return NineSlice(
        image = image,
        slice = BySide.of(slice) { Measure.of(it) ?: defaultSlice },
        isFilled = slice.member("isFilled").booleanOrNull() ?: false,
        width = (width as? JsonObject)?.let { BySide.of(it, EdgeWidth::of) } ?: BySide.all(defaultWidth),
        outset = BySide.of(json.member(keys.outset)) { EdgeWidth.of(it) ?: EdgeWidth.Times(0.0) },
        across = EdgeRepeat.of(repeats.firstOrNull()) ?: EdgeRepeat.STRETCH,
        down = EdgeRepeat.of(repeats.lastOrNull()) ?: EdgeRepeat.STRETCH
      )
    }
  }
}
