package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.decorations.HighlighterStyle
import com.avi12.intellijsvelte.decorations.colorOf
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field

/** Where a preview's attachment goes, as `PreviewPlacement` of `src/protocol/areas/language/insight/previews.ts` spells it. */
internal enum class PreviewPlacement(
  val wireName: String
) {
  BEFORE("before"),
  AFTER("after"),
  RANGE("range"),
  LINE_END("lineEnd"),
  ABOVE("above")
}

/** A range a preview styles or explains: a highlighter with [style] (null for a hover alone) and [hover]. */
internal data class PreviewRange(
  val start: Int,
  val end: Int,
  val style: HighlighterStyle?,
  val hover: String?
)

/** What one answer to `previews` draws: attachments as inlays, and ranges as highlighters. */
internal data class PreviewDrawing(
  val inlays: List<InlayItem>,
  val ranges: List<PreviewRange>
) {
  companion object {
    val EMPTY = PreviewDrawing(emptyList(), emptyList())

    /** Reads the answer to `previews`; a preview with a range outside the text, or a colour of no theme, is dropped. */
    fun parse(
      answer: JsonValue,
      textLength: Int
    ): PreviewDrawing {
      // A colour the theme cannot resolve is reported where it is read; only that preview is dropped
      val items = answer.itemsOrEmpty().mapNotNull { runCatching { parseOne(it, textLength) }.getOrNull() }
      return PreviewDrawing(items.mapNotNull { it.first }, items.mapNotNull { it.second })
    }

    private fun parseOne(
      value: JsonValue,
      textLength: Int
    ): Pair<InlayItem?, PreviewRange?>? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val isInside = start in 0..end && end <= textLength
      if (!isInside) {
        return null
      }
      val wirePlacement = value.member(Field.PLACEMENT).stringOrNull()
      val placement = PreviewPlacement.entries.firstOrNull { it.wireName == wirePlacement } ?: PreviewPlacement.BEFORE
      val hover = value.member(Field.HOVER).stringOrNull()
      val styleValue = value.member(Field.STYLE)
      val style =
        styleValue.takeUnless { it == JsonNull }?.let {
          HighlighterStyle(
            it,
            isSearchLookWhenUnstyled = false
          )
        }
      val hasRange = style != null || hover != null
      val range = PreviewRange(start, end, style, hover).takeIf { hasRange }
      val inlay =
        inlayOf(
          value,
          Anchor(start, end, placement),
          hover
        ).takeUnless { placement == PreviewPlacement.RANGE }
      return inlay to range
    }

    private data class Anchor(
      val start: Int,
      val end: Int,
      val placement: PreviewPlacement
    )

    private fun inlayOf(
      value: JsonValue,
      anchor: Anchor,
      hover: String?
    ): InlayItem? {
      val image = ImageSource.of(value.member(Field.IMAGE))
      val color = colorOf(value.member(Field.COLOR))
      val text = value.member(Field.TEXT).stringOrNull()?.takeIf { it.isNotEmpty() }
      val isEmpty = image == null && color == null && text == null
      if (isEmpty) {
        return null
      }
      val offset =
        when (anchor.placement) {
          PreviewPlacement.BEFORE, PreviewPlacement.ABOVE, PreviewPlacement.RANGE -> anchor.start
          PreviewPlacement.AFTER, PreviewPlacement.LINE_END -> anchor.end
        }
      val inlayPlacement =
        when (anchor.placement) {
          PreviewPlacement.LINE_END -> InlayPlacement.LINE_END
          PreviewPlacement.ABOVE -> InlayPlacement.ABOVE
          else -> InlayPlacement.INLINE
        }
      val size = InlayItem.DEFAULT_SIZE.toFloat()
      return InlayItem(
        offset = offset,
        image = image,
        width = size,
        height = size,
        tooltip = hover,
        onClickOpen = null,
        text = text,
        placement = inlayPlacement,
        color = color,
        fontFamily = value.member(Field.FONT_FAMILY).stringOrNull()
      )
    }
  }
}
