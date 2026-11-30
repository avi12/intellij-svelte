package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field

/** A file a click opens, at a line counted from zero. */
internal data class OpenTarget(
  val path: String,
  val line: Int
)

/** One picture the app puts in a line: where, what, how large in logical pixels, and what the pointer does on it. */
internal data class InlayItem(
  val offset: Int,
  val image: ImageSource,
  val width: Float,
  val height: Float,
  val tooltip: String?,
  val onClickOpen: OpenTarget?
) {
  companion object {
    private const val DEFAULT_SIZE = 16.0
    private const val MAX_SIZE = 512.0

    /** Reads the answer to `inlays`; a picture with no image or an offset outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<InlayItem> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): InlayItem? {
      val offset = value.member(Field.OFFSET).intOrNull()?.takeIf { it in 0..textLength } ?: return null
      val image = ImageSource.of(value.member(Field.IMAGE)) ?: return null
      val open = value.member(Field.ON_CLICK_OPEN)
      return InlayItem(
        offset,
        image,
        sizeOf(value.member(Field.WIDTH)),
        sizeOf(value.member(Field.HEIGHT)),
        value.member(Field.TOOLTIP).stringOrNull(),
        open.member(Field.PATH).stringOrNull()?.let { OpenTarget(it, open.member(Field.LINE).intOrNull() ?: 0) }
      )
    }

    private fun sizeOf(value: JsonValue): Float {
      val size = value.doubleOrNull()?.takeIf { it > 0 } ?: DEFAULT_SIZE
      return size.coerceAtMost(MAX_SIZE).toFloat()
    }
  }
}
