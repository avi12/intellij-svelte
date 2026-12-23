package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey

/** `white-space-collapse`: what the runs of spaces and the line breaks of a text become. */
internal enum class SpaceCollapse(
  override val wireName: String,
  val hasSpaces: Boolean = false,
  val hasBreaks: Boolean = false,
  /** Whether a line may break after every space, and none hangs past its end. */
  val isBreaking: Boolean = false
) : Named {
  COLLAPSE("collapse"),
  PRESERVE("preserve", hasSpaces = true, hasBreaks = true),
  PRESERVE_BREAKS("preserve-breaks", hasBreaks = true),
  PRESERVE_SPACES("preserve-spaces", hasSpaces = true),
  BREAK_SPACES("break-spaces", hasSpaces = true, hasBreaks = true, isBreaking = true),
}

/** The keywords of `white-space`, each two longhands at once. */
private enum class Legacy(
  override val wireName: String,
  val collapse: SpaceCollapse,
  val isWrapping: Boolean
) : Named {
  NORMAL("normal", SpaceCollapse.COLLAPSE, true),
  NOWRAP("nowrap", SpaceCollapse.COLLAPSE, false),
  PRE("pre", SpaceCollapse.PRESERVE, false),
  PRE_WRAP("pre-wrap", SpaceCollapse.PRESERVE, true),
  PRE_LINE("pre-line", SpaceCollapse.PRESERVE_BREAKS, true),
  BREAK_SPACES("break-spaces", SpaceCollapse.BREAK_SPACES, true),
}

/** What a text's spaces and line breaks do; null is what the component does by itself. */
internal data class WhiteSpace(
  val collapse: SpaceCollapse? = null,
  /** `text-wrap-mode`, or what `white-space` says of it. */
  val isWrapping: Boolean? = null,
  val isTrimmedBefore: Boolean = false,
  val isTrimmedAfter: Boolean = false
) {
  companion object {
    fun parse(json: JsonValue): WhiteSpace {
      val legacy = json.named(StyleKey.WHITE_SPACE, Legacy.entries)
      val mode = json.words(StyleKey.TEXT_WRAP_MODE).firstOrNull()
      val trims = json.words(StyleKey.WHITE_SPACE_TRIM)
      val isInner = "discard-inner" in trims
      return WhiteSpace(
        collapse = json.named(StyleKey.WHITE_SPACE_COLLAPSE, SpaceCollapse.entries) ?: legacy?.collapse,
        isWrapping = mode?.let { it == "wrap" } ?: legacy?.isWrapping,
        isTrimmedBefore = isInner || "discard-before" in trims,
        isTrimmedAfter = isInner || "discard-after" in trims
      )
    }
  }
}
