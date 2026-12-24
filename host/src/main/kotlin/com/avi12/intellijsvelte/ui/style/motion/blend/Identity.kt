package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue

private const val COLOR = "color"
private const val PERSPECTIVE = "perspective"

/** The step of a list that does nothing (`scale(1)`, `blur(0)`, a shadow of no color), what a shorter list ends with. */
internal object Identity {
  private val oneByDefault = setOf("scale", "scale3d", "brightness", "contrast", "opacity", "saturate")
  private val matrix = listOf(1.0, 0.0, 0.0, 1.0, 0.0, 0.0).map(::JsonNumber)

  /** Both lists at one length, or null when an item of the longer one has nothing that does nothing. */
  fun fill(
    from: List<JsonValue>,
    to: List<JsonValue>,
  ): Pair<List<JsonValue>, List<JsonValue>>? {
    val length = maxOf(from.size, to.size)
    val starts = List(length) { from.getOrNull(it) ?: of(to[it]) ?: return null }
    val ends = List(length) { to.getOrNull(it) ?: of(from[it]) ?: return null }
    return starts to ends
  }

  /** What does nothing in the place of [step], or null when it is not a step of numbers. */
  fun of(step: JsonValue): JsonValue? {
    if (step !is JsonObject) {
      return null
    }
    // An eye as far as it gets has no number that is the distance
    val isEye = JsonBlend.kindOf(step) == PERSPECTIVE
    if (isEye) {
      return null
    }
    val resting = 1.0.takeIf { JsonBlend.kindOf(step) in oneByDefault } ?: 0.0
    return JsonObject(step.members.mapValues { (name, value) -> member(name, value, resting) })
  }

  private fun member(
    name: String,
    value: JsonValue,
    resting: Double,
  ): JsonValue {
    val isColor = name.endsWith(COLOR, ignoreCase = true)
    return when (value) {
      is JsonNumber -> {
        if (isColor) {
          JsonNumber(ColorBlend.transparent(value.value.toInt()).toDouble())
        } else {
          JsonNumber(resting)
        }
      }

      is JsonString -> {
        ColorBlend.argbOf(value.value)?.let { JsonString(ColorBlend.textOf(ColorBlend.transparent(it))) }
          ?: value
      }

      is JsonArray -> {
        JsonArray(matrix)
      }

      is JsonObject -> {
        of(value) ?: value
      }

      else -> {
        value
      }
    }
  }
}
