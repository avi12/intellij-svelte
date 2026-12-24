package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member

/** A color of a gradient, or a hint of where the color half way between its neighbors is. */
internal data class ColorStop(
  /** Null is `currentcolor`, the color of the element's text. */
  val color: Int?,
  /** Null is spaced between its neighbors. */
  val position: Measure?,
  /** The colors on the way to the next stop, evenly spaced, where a straight line through sRGB is not it. */
  val ramp: List<Int> = emptyList(),
  val isHint: Boolean = false
) {
  companion object {
    /** `{color, position, ramp}` or `{isHint, position}`, as the style engine writes it. */
    fun of(json: JsonValue): ColorStop =
      ColorStop(
        color = json.member("color").intOrNull(),
        position = Measure.of(json.member("position")),
        ramp = json.member("ramp").itemsOrEmpty().mapNotNull { it.intOrNull() },
        isHint = json.member("isHint").booleanOrNull() ?: false
      )
  }
}
