package com.avi12.intellijsvelte.ui.style.box

/** How two pictures mix, of `background-blend-mode` and `mix-blend-mode`. */
internal enum class BlendMode(
  val wireName: String
) {
  NORMAL("normal"),
  MULTIPLY("multiply"),
  SCREEN("screen"),
  OVERLAY("overlay"),
  DARKEN("darken"),
  LIGHTEN("lighten"),
  COLOR_DODGE("color-dodge"),
  COLOR_BURN("color-burn"),
  HARD_LIGHT("hard-light"),
  SOFT_LIGHT("soft-light"),
  DIFFERENCE("difference"),
  EXCLUSION("exclusion"),
  HUE("hue"),
  SATURATION("saturation"),
  COLOR("color"),
  LUMINOSITY("luminosity"),
  PLUS_LIGHTER("plus-lighter"),
  PLUS_DARKER("plus-darker");

  companion object {
    fun of(name: String?): BlendMode = entries.firstOrNull { it.wireName == name } ?: NORMAL
  }
}
