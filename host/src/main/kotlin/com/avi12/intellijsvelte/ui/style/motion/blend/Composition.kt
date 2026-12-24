package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue

/** `animation-composition`: what a keyframe's value does to the one the element has without it. */
internal enum class Composition(
  val wireName: String,
) {
  REPLACE("replace"),
  ADD("add"),
  ACCUMULATE("accumulate"),
  ;

  /** What [value] of a keyframe comes to over [base]; a value that cannot be added takes its place. */
  fun compose(
    key: String,
    base: JsonValue,
    value: JsonValue,
  ): JsonValue {
    val isReplacing = this == REPLACE || JsonBlend.isMissing(base) || JsonBlend.isMissing(value)
    if (isReplacing) {
      return value
    }
    val isListed = base is JsonArray && value is JsonArray && !ValueBounds.isLayered(key)
    return if (isListed) {
      lists(base.items, value.items)
    } else {
      sum(key, base, value) ?: value
    }
  }

  // One list after the other: a transform on top of a transform, a shadow under a shadow
  private fun lists(
    base: List<JsonValue>,
    value: List<JsonValue>,
  ): JsonValue {
    val isPairing = this == ACCUMULATE && base.map(JsonBlend::kindOf) == value.map(JsonBlend::kindOf)
    val paired =
      if (isPairing) {
        base.zip(value).mapNotNull { (first, second) ->
          stepSum(first, second)
        }
      } else {
        emptyList()
      }
    return JsonArray(paired.takeIf { it.size == base.size && isPairing } ?: (base + value))
  }

  private fun stepSum(
    first: JsonValue,
    second: JsonValue,
  ): JsonValue? {
    val resting = Identity.of(first) as? JsonObject
    val isStep = first is JsonObject && second is JsonObject && resting != null
    if (!isStep) {
      return null
    }
    // What rests at one (a scale) adds up from there
    return JsonObject(
      first.members.mapValues { (name, value) ->
        val more = second.members[name]
        val rest = (resting.members[name] as? JsonNumber)?.value ?: 0.0
        val isNumber = value is JsonNumber && more is JsonNumber
        if (isNumber) {
          JsonNumber(value.value + more.value - rest)
        } else {
          more?.let { sum(name, value, it) } ?: value
        }
      },
    )
  }

  private fun sum(
    key: String,
    base: JsonValue,
    value: JsonValue,
  ): JsonValue? {
    val isNumber = base is JsonNumber && value is JsonNumber
    if (isNumber) {
      return JsonNumber(ValueBounds.hold(key, base.value + value.value))
    }
    return LengthBlend.sum(base, value)
  }

  companion object {
    fun of(name: String?): Composition? = entries.firstOrNull { it.wireName == name }
  }
}
