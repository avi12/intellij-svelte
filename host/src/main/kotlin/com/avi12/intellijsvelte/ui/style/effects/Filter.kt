package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** The `filter` functions that change each pixel's color by itself. */
internal enum class ColorFilterKind(
  val wireName: String
) {
  BRIGHTNESS("brightness"),
  CONTRAST("contrast"),
  GRAYSCALE("grayscale"),
  HUE_ROTATE("hue-rotate"),
  INVERT("invert"),
  OPACITY("opacity"),
  SATURATE("saturate"),
  SEPIA("sepia")
}

/** One function of `filter`; lengths are CSS pixels. */
internal sealed interface Filter {
  data class Colored(
    val kind: ColorFilterKind,
    val amount: Double
  ) : Filter

  data class Blurred(
    val radius: Double
  ) : Filter

  data class DropShadow(
    val shadow: Shadow
  ) : Filter

  companion object {
    /** One function as the style engine writes it, by its `kind`. */
    fun of(json: JsonValue): Filter? {
      val name = json.member("kind").stringOrNull()
      val isDropShadow = name == "drop-shadow"
      if (isDropShadow) {
        return dropShadow(json)
      }
      val isBlur = name == "blur"
      if (isBlur) {
        return Blurred(json.member("radius").doubleOrNull() ?: return null)
      }
      val kind = ColorFilterKind.entries.firstOrNull { it.wireName == name } ?: return null
      return Colored(kind, json.member("amount").doubleOrNull() ?: return null)
    }

    private fun dropShadow(json: JsonValue): DropShadow? {
      fun length(key: String): Double? = json.member(key).doubleOrNull()
      val across = length("x") ?: return null
      val down = length("y") ?: return null
      val blur = length("blur") ?: return null
      val shadow = Shadow(across, down, blur, spread = 0.0, color = json.member("color").intOrNull(), isInset = false)
      return DropShadow(shadow)
    }
  }
}
