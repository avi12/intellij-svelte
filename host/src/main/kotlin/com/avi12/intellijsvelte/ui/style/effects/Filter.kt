package com.avi12.intellijsvelte.ui.style.effects

import com.avi12.intellijsvelte.ui.style.Style

private const val SHADOW_WORDS = 5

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
    fun parse(text: String?): Filter? {
      val words = text?.split(' ') ?: return null
      val name = words.first()
      val isNameDropShadow = name == "drop-shadow"
      if (isNameDropShadow) {
        return dropShadow(words)
      }
      val amount = words.getOrNull(1)?.toDoubleOrNull() ?: return null
      val isNameBlur = name == "blur"
      if (isNameBlur) {
        return Blurred(amount)
      }
      val kind = ColorFilterKind.entries.firstOrNull { it.wireName == name } ?: return null
      return Colored(kind, amount)
    }

    // `drop-shadow x y blur color`
    private fun dropShadow(words: List<String>): DropShadow? {
      val isWordsSHADOWWORDSDifferent = words.size != SHADOW_WORDS
      if (isWordsSHADOWWORDSDifferent) {
        return null
      }
      val (x, y, blur) = words.subList(1, SHADOW_WORDS - 1).map { it.toDoubleOrNull() ?: return null }
      val color = Style.parseColor(words.last())
      return DropShadow(Shadow(x, y, blur, spread = 0.0, color = color, isInset = false))
    }
  }
}
