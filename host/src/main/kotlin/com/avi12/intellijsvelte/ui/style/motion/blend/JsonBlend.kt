package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

private const val COLOR = "color"
private const val KIND = "kind"
private const val AMOUNT = "amount"
private const val HUE_ROTATE = "hue-rotate"
private const val MOST_REPEATS = 64

/**
 * Between two values as the `style` attribute carries them, by what kind of value they are: numbers, lengths, colors,
 * lists and the objects made of them. So a style key moves without a word about it here. Null says that nothing is
 * between the two.
 */
internal object JsonBlend {
  /** [from] to [to], both a value of the style key [key]. */
  fun blend(
    key: String,
    from: JsonValue,
    to: JsonValue,
    mix: Mix
  ): JsonValue? {
    val isSame = from == to
    if (isSame) {
      return to
    }
    return when {
      key == StyleKey.FONT_PALETTE -> PaletteBlend.blend(from, to, mix)
      Lengths.isMeasure(from) || Lengths.isMeasure(to) -> LengthBlend.measure(from, to, mix)
      from is JsonNumber && to is JsonNumber -> number(key, from.value, to.value, mix)
      from is JsonArray && to is JsonArray -> list(key, from.items, to.items, mix)
      from is JsonObject && to is JsonObject -> members(from, to, mix)
      else -> color(from, to, mix) ?: LengthBlend.blend(from, to, mix)
    }
  }

  /** [blend], or the nearer of the two when nothing is between them. */
  fun nearest(
    key: String,
    from: JsonValue,
    to: JsonValue,
    mix: Mix
  ): JsonValue = blend(key, from, to, mix) ?: to.takeIf { mix.isPastHalf } ?: from

  // A color that is not on its own is the bits of its bytes
  private fun number(
    key: String,
    from: Double,
    to: Double,
    mix: Mix
  ): JsonValue {
    val isColor = key.endsWith(COLOR, ignoreCase = true)
    if (isColor) {
      return JsonNumber(ColorBlend.blend(from.toInt(), to.toInt(), mix).toDouble())
    }
    return JsonNumber(ValueBounds.hold(key, mix.number(from, to)))
  }

  private fun color(
    from: JsonValue,
    to: JsonValue,
    mix: Mix
  ): JsonValue? {
    val start = (from as? JsonString)?.value?.let(ColorBlend::argbOf) ?: return null
    val end = (to as? JsonString)?.value?.let(ColorBlend::argbOf) ?: return null
    return JsonString(ColorBlend.textOf(ColorBlend.blend(start, end, mix)))
  }

  private fun list(
    key: String,
    from: List<JsonValue>,
    to: List<JsonValue>,
    mix: Mix
  ): JsonValue? {
    val isTransform = key == StyleKey.TRANSFORM
    if (isTransform) {
      return TransformBlend.blend(from, to, mix)
    }
    val (starts, ends) = paired(key, from, to) ?: return null
    val mixed = starts.zip(ends) { start, end -> blend(key, start, end, mix) ?: return null }
    return JsonArray(mixed)
  }

  // As CSS pairs two lists: one of layers repeats, any other is filled with what does nothing
  private fun paired(
    key: String,
    from: List<JsonValue>,
    to: List<JsonValue>
  ): Pair<List<JsonValue>, List<JsonValue>>? {
    val isLayered = ValueBounds.isLayered(key)
    if (!isLayered) {
      return Identity.fill(from, to)
    }
    val isEmptySide = from.isEmpty() || to.isEmpty()
    val count = generateSequence(maxOf(from.size, to.size)) { it + maxOf(from.size, to.size) }
    val length =
      count.take(MOST_REPEATS).firstOrNull { !isEmptySide && it % from.size == 0 && it % to.size == 0 } ?: return null
    return List(length) { from[it % from.size] } to List(length) { to[it % to.size] }
  }

  /** Between two objects of one kind, a member that has nothing between changing half way; null when no member moves. */
  fun members(
    from: JsonObject,
    to: JsonObject,
    mix: Mix
  ): JsonObject? {
    val isOtherKind = from.member(KIND) != to.member(KIND)
    if (isOtherKind) {
      return null
    }
    var isMoving = false
    val mixed = LinkedHashMap<String, JsonValue>()
    for (name in from.members.keys + to.members.keys) {
      val (start, end) = from.member(name) to to.member(name)
      val between = blend(name, start, end, mix)
      isMoving = isMoving || (between != null && start != end)
      mixed[name] = held(from, name, between ?: end.takeIf { mix.isPastHalf } ?: start)
    }
    return JsonObject(mixed).takeIf { isMoving || from == to }
  }

  // A filter's amount is never under zero, but for an angle
  private fun held(
    owner: JsonObject,
    name: String,
    value: JsonValue
  ): JsonValue {
    val isFilterAmount = name == AMOUNT && kindOf(owner) != HUE_ROTATE
    return JsonNumber(0.0).takeIf { isFilterAmount && value is JsonNumber && value.value < 0 } ?: value
  }

  /** The `kind` of a step of a list. */
  fun kindOf(value: JsonValue): String? = value.member(KIND).stringOrNull()

  fun isMissing(value: JsonValue?): Boolean = value == null || value == JsonNull
}
