package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage

/** `initial-letter`: how many lines the first letter is tall, and how many of them it goes down. */
internal data class InitialLetter(
  val lines: Double,
  val sink: Int
) {
  companion object {
    fun parse(json: JsonValue): InitialLetter? {
      val sizes = json.member(StyleKey.INITIAL_LETTER).itemsOrEmpty().mapNotNull { it.doubleOrNull() }
      return sizes.takeIf { it.size == 2 }?.let { InitialLetter(it.first(), it.last().toInt()) }
    }
  }
}

/** A part of generated content: a text, or a picture that stands among the letters. */
internal sealed interface ContentPiece {
  data class Words(
    val text: String
  ) : ContentPiece

  data class Picture(
    val image: BackgroundImage
  ) : ContentPiece
}

/** What a `::before`, an `::after` or a `::marker` generates beyond a plain text. */
internal data class ContentPieces(
  val pieces: List<ContentPiece>,
  /** What a screen reader says in its place. */
  val alternative: String?,
  /** `list-style-position: inside`, for a marker. */
  val isInside: Boolean
) {
  companion object {
    fun parse(json: JsonValue): ContentPieces? {
      val pieces =
        json.member(StyleKey.CONTENT_PIECES).itemsOrEmpty().mapNotNull { piece ->
          val text = piece.stringOrNull()?.let(ContentPiece::Words)
          text ?: BackgroundImage.of(piece)?.let(ContentPiece::Picture)
        }
      val alternative = json.member(StyleKey.CONTENT_ALT).stringOrNull()
      val isInside = json.member(StyleKey.MARKER_POSITION).stringOrNull() == "inside"
      val isPlain = pieces.isEmpty() && alternative == null && !isInside
      return ContentPieces(pieces, alternative, isInside).takeIf { !isPlain }
    }
  }
}
