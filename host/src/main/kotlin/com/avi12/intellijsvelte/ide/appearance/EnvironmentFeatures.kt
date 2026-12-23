package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import java.awt.Dimension

/** What the platform could be asked; each is null where it has no way to tell. */
internal data class PlatformFacts(
  /** The operating system's high contrast mode (Windows); null where there is none to ask. */
  val isSystemHighContrast: Boolean?,
  val isHighContrastTheme: Boolean,
  val isMotionReduced: Boolean?,
  /** The number of mouse buttons, null or not above zero when no mouse is known. */
  val mouseButtons: Int?,
  val scale: Double,
  val displayBitDepth: Int?,
  /** The IDE's UI language as a BCP 47 tag. */
  val locale: String,
  /** The system colors of CSS in the IDE's theme, as hex by name. */
  val systemColors: Map<String, String> = emptyMap(),
  /** How large the parts of the IDE's fonts are, by family. */
  val fonts: Map<String, FontMeasures> = emptyMap(),
  /** Whether the system inverts the colors of the screen; null where there is no way to tell. */
  val isColorInverted: Boolean? = null,
  val isTransparencyReduced: Boolean? = null,
  /** The size of the main screen in CSS pixels. */
  val screen: Dimension? = null
)

/**
 * The media features of `environmentChanged`, spelled as a stylesheet's query spells them; a null is a feature the
 * platform cannot answer, which the app reports once by name when a query asks for it.
 */
internal data class EnvironmentFeatures(
  val reducedMotion: String?,
  val contrast: String?,
  val reducedTransparency: String?,
  val forcedColors: String,
  val scale: Double,
  val hover: String?,
  val pointer: String?,
  val update: String,
  val scripting: String,
  val displayMode: String,
  val colorBits: Int?,
  val locale: String,
  val systemColors: Map<String, String>,
  val fonts: Map<String, FontMeasures>,
  val invertedColors: String?,
  val screen: Dimension?
) {
  fun toJson(): JsonValue =
    jsonObject(
      Field.REDUCED_MOTION to reducedMotion.toJson(),
      Field.CONTRAST to contrast.toJson(),
      Field.REDUCED_TRANSPARENCY to reducedTransparency.toJson(),
      Field.FORCED_COLORS to forcedColors.toJson(),
      Field.SCALE to JsonNumber(scale),
      Field.HOVER to hover.toJson(),
      Field.ANY_HOVER to hover.toJson(),
      Field.POINTER to pointer.toJson(),
      Field.ANY_POINTER to pointer.toJson(),
      Field.UPDATE to update.toJson(),
      Field.SCRIPTING to scripting.toJson(),
      Field.DISPLAY_MODE to displayMode.toJson(),
      Field.COLOR_BITS to (colorBits?.toJson() ?: JsonNull),
      Field.LOCALE to locale.toJson(),
      Field.SYSTEM_COLORS to JsonObject(systemColors.mapValues { it.value.toJson() }),
      Field.FONTS to JsonObject(fonts.mapValues { it.value.toJson() }),
      Field.INVERTED_COLORS to invertedColors.toJson(),
      Field.SCREEN_WIDTH to (screen?.width?.toJson() ?: JsonNull),
      Field.SCREEN_HEIGHT to (screen?.height?.toJson() ?: JsonNull)
    )

  companion object {
    private const val BITS_PER_CHANNEL_SRGB = 8
    private const val BITS_PER_CHANNEL_DEEP = 10
    private const val DEPTH_SRGB = 24
    private const val DEPTH_SRGB_ALPHA = 32
    private const val DEPTH_DEEP = 30

    /**
     * Answers each feature from the facts: a contrast or a motion preference the system does not say is unknown, and so
     * are transparency, an inverted screen and a pointer with no known mouse.
     */
    fun of(facts: PlatformFacts): EnvironmentFeatures {
      val hasMouse = (facts.mouseButtons ?: 0) > 0
      return EnvironmentFeatures(
        reducedMotion = reductionOf(facts.isMotionReduced),
        contrast = contrastOf(facts),
        reducedTransparency = reductionOf(facts.isTransparencyReduced),
        forcedColors = "active".takeIf { facts.isSystemHighContrast == true } ?: "none",
        scale = facts.scale,
        hover = "hover".takeIf { hasMouse },
        pointer = "fine".takeIf { hasMouse },
        update = "fast",
        scripting = "enabled",
        displayMode = "standalone",
        colorBits = colorBitsOf(facts.displayBitDepth),
        locale = facts.locale,
        systemColors = facts.systemColors,
        fonts = facts.fonts,
        invertedColors = facts.isColorInverted?.let { "inverted".takeIf { _ -> it } ?: "none" },
        screen = facts.screen
      )
    }

    private fun reductionOf(isReduced: Boolean?): String? =
      isReduced?.let { "reduce".takeIf { _ -> it } ?: "no-preference" }

    private fun contrastOf(facts: PlatformFacts): String? =
      when {
        facts.isSystemHighContrast == true || facts.isHighContrastTheme -> "more"
        facts.isSystemHighContrast == false -> "no-preference"
        else -> null
      }

    private fun colorBitsOf(bitDepth: Int?): Int? =
      when (bitDepth) {
        DEPTH_SRGB, DEPTH_SRGB_ALPHA -> BITS_PER_CHANNEL_SRGB
        DEPTH_DEEP -> BITS_PER_CHANNEL_DEEP
        else -> null
      }
  }
}
