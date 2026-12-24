package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val COLOR_SUFFIX = "Color"
private const val NORMAL_WEIGHT = 400.0
private const val CENTER = 0.5

/** The size an element has where its style says none, before a change and after it. */
internal interface RestingSize {
  /** Whether a size may move to and from the one it has by itself. */
  val isMeasured: Boolean

  fun startOf(key: String): JsonValue?

  fun endOf(key: String): JsonValue?
}

/**
 * What an element shows for a style key its style says nothing of: what [ofComponent] knows of the component (its own
 * colors), its size as [sizes] measures it, else the value CSS starts from. Null for a value that is a word (`auto`, `none`).
 */
internal class Resting(
  private val ofComponent: (key: String) -> JsonValue? = { null },
  private val sizes: RestingSize? = null,
) {
  /** Whether [key] is a size that moves to and from `auto`, which is measured only once it is needed. */
  fun isMeasured(key: String): Boolean = key in SIZES && sizes?.isMeasured == true

  /** The measured size of [key] before the change, or after it. */
  fun sizeOf(
    key: String,
    isAfter: Boolean,
  ): JsonValue? =
    if (isAfter) {
      sizes?.endOf(key)
    } else {
      sizes?.startOf(key)
    }

  /** The stand-in for a missing value of [key], of the kind [other] is. */
  fun of(
    key: String,
    other: JsonValue,
  ): JsonValue? {
    val isWord = key in words || ValueBounds.isLayered(key)
    val shown = ofComponent(key) ?: initials[key] ?: zeroOf(other).takeUnless { isWord }
    return shown.takeUnless { it == JsonNull }
  }

  private fun zeroOf(other: JsonValue): JsonValue? =
    when (other) {
      is JsonNumber -> {
        JsonNumber(0.0)
      }

      is JsonArray -> {
        JsonArray(emptyList())
      }

      is JsonString -> {
        ColorBlend.argbOf(other.value)?.let(::clear)
          ?: JsonNumber(0.0).takeIf { LengthBlend.isLength(other) }
      }

      else -> {
        null
      }
    }

  companion object {
    /** The keys of a size, which `interpolate-size` lets move to and from `auto`. */
    val SIZES =
      setOf(
        StyleKey.WIDTH,
        StyleKey.HEIGHT,
        StyleKey.MIN_WIDTH,
        StyleKey.MIN_HEIGHT,
        StyleKey.MAX_WIDTH,
        StyleKey.MAX_HEIGHT,
        StyleKey.FLEX_BASIS,
      )

    // `auto`, `none` or `normal` where nothing is said: no number to start from
    private val words =
      SIZES +
        setOf(
          StyleKey.TOP,
          StyleKey.RIGHT,
          StyleKey.BOTTOM,
          StyleKey.LEFT,
          StyleKey.Z_INDEX,
          StyleKey.LINE_HEIGHT,
          StyleKey.LINE_HEIGHT_RATIO,
          StyleKey.ASPECT_RATIO,
        )
    private val half = JsonObject(mapOf("amount" to JsonNumber(CENTER), "isShare" to JsonBoolean(true)))
    private val initials: Map<String, JsonValue> =
      mapOf(
        StyleKey.OPACITY to JsonNumber(1.0),
        StyleKey.FLEX_SHRINK to JsonNumber(1.0),
        StyleKey.FONT_WEIGHT to JsonNumber(NORMAL_WEIGHT),
        StyleKey.TRANSFORM_ORIGIN to JsonObject(mapOf("x" to half, "y" to half)),
      )

    /** Whether a key holds the color of a line or a mark, which is the text's where nothing is said. */
    fun isTextColored(key: String): Boolean = key.endsWith(COLOR_SUFFIX) && key != StyleKey.BACKGROUND_COLOR

    private fun clear(argb: Int): JsonValue = JsonString(ColorBlend.textOf(ColorBlend.transparent(argb)))
  }
}
