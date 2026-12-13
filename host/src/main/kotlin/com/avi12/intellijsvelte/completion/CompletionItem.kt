package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field
import javax.swing.Icon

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
  val priority: Double? = null,
  val sortText: String? = null,
  val isEnrich: Boolean = false
) {
  /** What makes two suggestions the same row: the label, what choosing it inserts and what it replaces. */
  private val identity: List<String> get() = listOf(label, insertText, prefix, tail)

  /** This row with what it lacks taken from [other], a row of the same identity; a row that adds beats one that enriches. */
  private fun filledFrom(other: CompletionItem): CompletionItem =
    copy(
      detail = detail ?: other.detail,
      image = image ?: other.image,
      fontFamily = fontFamily ?: other.fontFamily,
      documentation = documentation ?: other.documentation,
      priority = priority ?: other.priority,
      sortText = sortText ?: other.sortText,
      isEnrich = isEnrich && other.isEnrich
    )

  /** The icon of the row: its picture, else a sample of its font. */
  val icon: Icon? get() = image?.let { ImageIcons.icon(it, ICON_SIZE, ICON_SIZE) } ?: fontFamily?.let(::FontSampleIcon)

  companion object {
    private const val ICON_SIZE = 16f

    /**
     * The suggestions of several providers as one list: a row two providers both offer is shown once, from the
     * first, with what it lacks (documentation, icon, detail, ranking) taken from the others.
     */
    fun merge(perProvider: List<List<CompletionItem>>): List<CompletionItem> =
      perProvider
        .flatten()
        .groupBy { it.identity }
        .values
        .map { same -> same.reduce(CompletionItem::filledFrom) }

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
        value.member(Field.PRIORITY).doubleOrNull(),
        value.member(Field.SORT_TEXT).stringOrNull(),
        value.member(Field.ENRICH).booleanOrNull() ?: false
      )
    }
  }
}
