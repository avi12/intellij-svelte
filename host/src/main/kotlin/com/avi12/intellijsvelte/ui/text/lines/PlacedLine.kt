package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import java.awt.font.TextLayout

/** What is drawn at one place of a line: letters, a picture, or a mark the text does not have (a hyphen, an ellipsis). */
internal class PlacedPiece(
  val look: LetterLook,
  val left: Double,
  val width: Double,
  /** The letters as they are drawn, null for a picture and for a gap. */
  val layout: TextLayout?,
  /** The letters it is of, empty for a mark the text does not have. */
  val letters: IntRange,
  val isUpright: Boolean = false
) {
  val right: Double
    get() = left + width

  /** The same piece in another place. */
  fun at(left: Double) = PlacedPiece(look, left, width, layout, letters, isUpright)
}

/** The pieces of a line beside each other, with where the text in it starts and how wide it is. */
internal class LinePieces(
  val pieces: List<PlacedPiece>,
  val left: Double,
  val width: Double
) {
  /** The same pieces further to the right. */
  fun movedBy(distance: Double) = LinePieces(pieces.map { it.at(it.left + distance) }, left + distance, width)
}

/** A line with everything in its place, in pixels from the top left of the text. */
internal class PlacedLine(
  val span: LineSpan,
  val content: LinePieces,
  val top: Double,
  /** How far it reaches above its baseline and below it. */
  val reach: Reach,
  /** How much larger its letters are drawn (`text-fit`). */
  val scale: Double = 1.0
) {
  val pieces: List<PlacedPiece>
    get() = content.pieces

  /** How far its baseline is below its top. */
  val baseline: Double
    get() = reach.above

  val height: Double
    get() = reach.height * scale

  val width: Double
    get() = content.width * scale

  /** The same line in another place. */
  fun at(top: Double) = PlacedLine(span, content, top, reach, scale)
}

/** A text laid out: its lines and the room they take. */
internal class PlacedText(
  val text: String,
  val lines: List<PlacedLine>,
  val width: Double,
  val height: Double,
  /** Where the first line starts above the box, for `text-box-trim`. */
  val trimmedTop: Double,
  /** Whether some of the text is not shown. */
  val isCut: Boolean
)
