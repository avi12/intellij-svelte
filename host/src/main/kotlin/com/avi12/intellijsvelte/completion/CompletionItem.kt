package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field

/**
 * One suggestion of the app, with what choosing it does worked out against the text it was asked about: [prefix]
 * is what the user already typed of it (the list filters on it as they type on), and [tail] the text after the
 * caret that goes away with it.
 */
internal data class CompletionItem(
  val label: String,
  val insertText: String,
  val prefix: String,
  val tail: String,
  val detail: String?,
  val image: ImageSource?,
  val fontFamily: String?,
  val documentation: String?,
  val priority: Double? = null
) {
  /** What makes two suggestions the same row: the label, what choosing it inserts and what it replaces. */
  private val identity: List<String> get() = listOf(label, insertText, prefix, tail)

  companion object {
    /** The suggestions of several providers as one list: a row two providers both offer is shown once, from the first. */
    fun merge(perProvider: List<List<CompletionItem>>): List<CompletionItem> =
      perProvider.flatten().distinctBy { it.identity }

    /**
     * Reads the answer to `complete` for the caret at [offset] of [text]. A suggestion whose range does not hold
     * the caret, or is outside the text, is dropped: the list can only replace around the caret.
     */
    fun parseAll(
      answer: JsonValue,
      text: CharSequence,
      offset: Int
    ): List<CompletionItem> {
      val images = sharedImages(answer.member(Field.IMAGES))
      return answer.member(Field.ITEMS).itemsOrEmpty().mapNotNull { parse(it, images, text, offset) }
    }

    /** The pictures the answer sends once, by the id its suggestions name. */
    private fun sharedImages(images: JsonValue): Map<String, ImageSource> =
      (images as? JsonObject)
        ?.members
        .orEmpty()
        .mapNotNull { (id, image) ->
          ImageSource.of(image)?.let { id to it }
        }.toMap()

    private fun parse(
      value: JsonValue,
      images: Map<String, ImageSource>,
      text: CharSequence,
      offset: Int
    ): CompletionItem? {
      val label = value.member(Field.LABEL).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val start = value.member(Field.REPLACE_START).intOrNull() ?: offset
      val end = value.member(Field.REPLACE_END).intOrNull() ?: offset
      val isAroundCaret = start in 0..offset && offset <= end && end <= text.length
      if (!isAroundCaret) {
        return null
      }
      return CompletionItem(
        label,
        value.member(Field.INSERT_TEXT).stringOrNull() ?: label,
        text.subSequence(start, offset).toString(),
        text.subSequence(offset, end).toString(),
        value.member(Field.DETAIL).stringOrNull(),
        ImageSource.of(value.member(Field.IMAGE)) ?: value.member(Field.IMAGE_ID).stringOrNull()?.let(images::get),
        value.member(Field.FONT_FAMILY).stringOrNull(),
        value.member(Field.DOCUMENTATION).stringOrNull(),
        value.member(Field.PRIORITY).doubleOrNull()
      )
    }
  }
}
