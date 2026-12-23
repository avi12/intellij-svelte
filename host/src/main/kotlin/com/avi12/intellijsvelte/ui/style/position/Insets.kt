package com.avi12.intellijsvelte.ui.style.position

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length

/** The two sides of one axis, null for `auto`. */
internal data class AxisInsets(
  val before: Length? = null,
  val after: Length? = null
) {
  fun swapped() = AxisInsets(after, before)
}

/** `top`, `right`, `bottom` and `left`. */
internal data class Insets(
  val across: AxisInsets = AxisInsets(),
  val down: AxisInsets = AxisInsets()
) {
  companion object {
    fun parse(json: JsonValue): Insets {
      fun length(key: String) = Length.of(json.member(key))
      return Insets(
        across = AxisInsets(length(StyleKey.LEFT), length(StyleKey.RIGHT)),
        down = AxisInsets(length(StyleKey.TOP), length(StyleKey.BOTTOM))
      )
    }
  }
}
