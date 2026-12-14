package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field
import java.awt.Color

/** A file a click opens, at a line counted from zero. */
internal data class OpenTarget(
  val path: String,
  val line: Int
) {
  /** The target as the text a hint's click carries: the line, a colon, the path. */
  val payload: String
    get() = "$line$SEPARATOR$path"

  companion object {
    private const val SEPARATOR = ':'

    /** Reads [payload] back; text that is not one gives null. */
    fun ofPayload(text: String): OpenTarget? {
      val line = text.substringBefore(SEPARATOR, "").toIntOrNull() ?: return null
      val path = text.substringAfter(SEPARATOR).takeIf { it.isNotEmpty() } ?: return null
      return OpenTarget(path, line)
    }
  }
}

/** Where a text hint is drawn, as `InlayPlacement` of `src/protocol/areas/language/insight/inlays.ts` spells it. */
internal enum class InlayPlacement(
  val wireName: String
) {
  INLINE("inline"),
  LINE_END("lineEnd"),
  ABOVE("above")
}

/**
 * One picture or text hint of the app: where, what, how large a picture is in logical pixels, and what the pointer
 * does on it. One of [image], [color] and [text] is set, drawn in that order of preference.
 */
internal data class InlayItem(
  val offset: Int,
  val image: ImageSource?,
  val width: Float,
  val height: Float,
  val tooltip: String?,
  val onClickOpen: OpenTarget?,
  val text: String? = null,
  val placement: InlayPlacement = InlayPlacement.INLINE,
  val color: Color? = null,
  val fontFamily: String? = null
) {
  companion object {
    const val DEFAULT_SIZE = 16.0
    private const val MAX_SIZE = 512.0

    /** Reads the answer to `inlays`; one with neither image nor text, or an offset outside the text, is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<InlayItem> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): InlayItem? {
      val offset = value.member(Field.OFFSET).intOrNull()?.takeIf { it in 0..textLength } ?: return null
      val image = ImageSource.of(value.member(Field.IMAGE))
      val text = value.member(Field.TEXT).stringOrNull()?.takeIf { it.isNotEmpty() }
      val isEmpty = image == null && text == null
      if (isEmpty) {
        return null
      }
      val placement = value.member(Field.PLACEMENT).stringOrNull()
      val open = value.member(Field.ON_CLICK_OPEN)
      return InlayItem(
        offset,
        image,
        sizeOf(value.member(Field.WIDTH)),
        sizeOf(value.member(Field.HEIGHT)),
        value.member(Field.TOOLTIP).stringOrNull(),
        open.member(Field.PATH).stringOrNull()?.let { OpenTarget(it, open.member(Field.LINE).intOrNull() ?: 0) },
        text,
        InlayPlacement.entries.firstOrNull { it.wireName == placement } ?: InlayPlacement.INLINE
      )
    }

    private fun sizeOf(value: JsonValue): Float {
      val size = value.doubleOrNull()?.takeIf { it > 0 } ?: DEFAULT_SIZE
      return size.coerceAtMost(MAX_SIZE).toFloat()
    }
  }
}
