package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey

/** `direction`: which way a text and the children of a panel run. */
internal enum class TextDirection(
  override val wireName: String
) : Named {
  LTR("ltr"),
  RTL("rtl"),
}

/** `unicode-bidi`, for the keywords that change how one text is ordered. */
internal enum class BidiRule(
  override val wireName: String
) : Named {
  EMBED("embed"),
  ISOLATE("isolate"),
  OVERRIDE("bidi-override"),
  ISOLATE_OVERRIDE("isolate-override"),
  PLAINTEXT("plaintext"),
  ;

  val isOverride: Boolean
    get() = this == OVERRIDE || this == ISOLATE_OVERRIDE
}

/** `writing-mode`, for a text that runs down or up; none for one that runs across. */
internal enum class WritingMode(
  override val wireName: String,
  /** Whether the lines follow each other to the right. */
  val isRightward: Boolean,
  /** Whether every letter lies on its side, whatever `text-orientation` says. */
  val isSideways: Boolean,
  /** Whether the text runs up. */
  val isUpward: Boolean = false
) : Named {
  VERTICAL_RL("vertical-rl", isRightward = false, isSideways = false),
  VERTICAL_LR("vertical-lr", isRightward = true, isSideways = false),
  SIDEWAYS_RL("sideways-rl", isRightward = false, isSideways = true),
  SIDEWAYS_LR("sideways-lr", isRightward = true, isSideways = true, isUpward = true),
}

internal enum class TextOrientation(
  override val wireName: String
) : Named {
  MIXED("mixed"),
  UPRIGHT("upright"),
  SIDEWAYS("sideways"),
}

/** What the stylesheets say of a text beyond its color and the family, the size and the weight of its font. */
internal data class TextStyle(
  val font: FontSettings = FontSettings(),
  val lines: LineRules = LineRules(),
  val ornaments: Ornaments = Ornaments(),
  val direction: TextDirection? = null,
  val bidi: BidiRule? = null,
  val writing: WritingMode? = null,
  val orientation: TextOrientation = TextOrientation.MIXED,
  /** `text-combine-upright: all`: a vertical text in the square of one letter. */
  val isCombined: Boolean = false,
  val initialLetter: InitialLetter? = null,
  val content: ContentPieces? = null
) {
  /** Whether Swing's own text painting cannot show it, so the host lays the text out and paints it. */
  val isDrawn: Boolean
    get() {
      val isOrdered = bidi != null || writing != null
      return font.isDrawn || lines.isDrawn || ornaments.isDrawn || isOrdered
    }

  companion object {
    fun parse(json: JsonValue) =
      TextStyle(
        font = FontSettings.parse(json),
        lines = LineRules.parse(json),
        ornaments = Ornaments.parse(json),
        direction = json.named(StyleKey.DIRECTION, TextDirection.entries),
        bidi = json.named(StyleKey.UNICODE_BIDI, BidiRule.entries),
        writing = json.named(StyleKey.WRITING_MODE, WritingMode.entries),
        orientation = json.named(StyleKey.TEXT_ORIENTATION, TextOrientation.entries) ?: TextOrientation.MIXED,
        isCombined = "all" in json.words(StyleKey.TEXT_COMBINE),
        initialLetter = InitialLetter.parse(json),
        content = ContentPieces.parse(json)
      )
  }
}
