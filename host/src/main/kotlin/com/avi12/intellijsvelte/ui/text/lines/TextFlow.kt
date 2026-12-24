package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.text.LineAlign
import com.avi12.intellijsvelte.ui.style.text.LineRules
import com.avi12.intellijsvelte.ui.text.letters.Letters
import com.intellij.util.ui.JBUI
import java.util.Locale

private const val ELLIPSIS = "…"
private const val ROUNDING = 0.5

/** Everything a text is laid out by beside its letters. */
internal class FlowSetup(
  val rules: LineRules,
  val heights: LineHeights,
  val spacing: Spacing,
  val flowing: Flowing,
  val align: LineAlign,
  val locale: Locale
)

/** A text that can be laid out at any width. */
internal class TextFlow(
  private val letters: Letters,
  private val setup: FlowSetup,
  private val initial: Initial? = null
) {
  private val rules = setup.rules
  private val pixel = JBUI.scale(1f).toDouble()
  private val atoms = Atoms(letters, setup.spacing, setup.flowing, setup.heights.context)
  private val breaks = LineBreaks(letters, rules, setup.locale)
  private val placer = LinePlacer(letters.text, atoms, rules, setup.align, setup.flowing.isRightToLeft)

  /** The text with as much width as it likes. */
  val natural: PlacedText by lazy { place(null) }

  /** The least width at which nothing runs past the end of a line. */
  val narrowest: Double by lazy { maker(null).narrowest() }

  fun at(width: Double): PlacedText = natural.takeIf { isAsNatural(width) } ?: place(width)

  /** The text in a box this wide, each line in the room [free] leaves it there. */
  fun beside(
    width: Double,
    free: FreeRoom
  ): PlacedText {
    val maker = maker(width)
    val above = rules.trim?.let(setup.heights::trims)?.first ?: 0.0
    val filling = FreeLines(letters.text.length, maker, free, width, setup.heights.strut.height, above)
    val lines =
      filling.fill(0.0, rules.clamp ?: Int.MAX_VALUE) { line ->
        val span = line.span
        val end = endOf(line.room.end.isCut, maker.widthOf(span.start, span.end), line.room.inner)
        val content = placer.place(span, maker.visibleEnd(span.start, span.end), line.room.copy(end = end))
        PlacedLine(span, content.movedBy(line.insets.left), line.top, setup.heights.of(content.pieces))
      }
    return placed(lines, width, width, lines.last().span.end < letters.text.length)
  }

  // Nothing changes at a width the text does not fill, unless its lines go to the far side of it
  private fun isAsNatural(width: Double): Boolean {
    val isSpread = rules.lastAlign != null || rules.fit != null || setup.align != LineAlign.START
    val isShareIndented = rules.indent != null && rules.indent.length.on(LengthBasis(null, pixel)) == null
    val isMoved = isSpread || isShareIndented || setup.flowing.isRightToLeft
    return width >= natural.width && !isMoved
  }

  private fun maker(width: Double?): LineMaker {
    val indent = rules.indent
    val amount = indent?.length?.on(LengthBasis(width ?: 0.0, pixel)) ?: 0.0
    return LineMaker(letters.text, breaks, atoms, rules) { index, isAfterBreak ->
      val isFirst = index == 0 || (indent?.isEachLine == true && isAfterBreak)
      val isIndented = isFirst != (indent?.isHanging == true)
      (amount.takeIf { isIndented } ?: 0.0) + (initial?.indentOf(index) ?: 0.0)
    }
  }

  private fun place(width: Double?): PlacedText {
    val maker = maker(width)
    val all = maker.lines(width)
    val shown = rules.clamp?.let(all::take) ?: all
    val isClamped = shown.size < all.size
    val indents = shown.indices.map { maker.indentOf(it, shown.getOrNull(it - 1)?.isForced == true) }
    val widths = shown.map { maker.widthOf(it.start, it.end) }
    val room = width ?: shown.indices.maxOf { widths[it] + indents[it] }
    val scales = FitScale(rules.fit, width).of(widths)
    val lines = ArrayList<PlacedLine>()
    var top = initial?.roomAbove(setup.heights) ?: 0.0
    shown.forEachIndexed { index, span ->
      val scale = scales[index]
      val isLast = index == shown.lastIndex
      val end = endOf(isLast && isClamped, widths[index], width?.div(scale))
      val lineRoom = LineRoom(room / scale, indents[index], index == 0, isLast, end)
      val content = placer.place(span, maker.visibleEnd(span.start, span.end), lineRoom)
      lines.add(PlacedLine(span, content, top, setup.heights.of(content.pieces), scale))
      top += lines.last().height
    }
    return placed(lines, width, room, isClamped)
  }

  private fun placed(
    lines: List<PlacedLine>,
    width: Double?,
    room: Double,
    isClamped: Boolean
  ): PlacedText {
    val (over, under) = rules.trim?.let(setup.heights::trims) ?: (0.0 to 0.0)
    val bottom = lines.last().let { it.top + it.height } + (initial?.roomBelow(lines.size, setup.heights) ?: 0.0)
    val filled = lines.maxOf { it.content.left.coerceAtLeast(0.0) * it.scale + it.width }
    return PlacedText(
      text = letters.text,
      lines = lines,
      width = room.takeIf { width != null } ?: filled,
      height = bottom - over - under,
      trimmedTop = over,
      isCut = isClamped
    )
  }

  // A line that does not fit is cut with the mark the style names, an ellipsis when it names none
  private fun endOf(
    isClampedHere: Boolean,
    natural: Double,
    width: Double?
  ): LineEnd {
    val isTooWide = width != null && natural > width + ROUNDING
    // A word too long for a line that wraps runs past its end, as on the web
    val isLeftAlone = rules.isWrapping && rules.cut == null
    val isCut = isClampedHere || (isTooWide && !isLeftAlone)
    if (!isCut) {
      return LineEnd(null, isCut = false)
    }
    val marks = rules.cut ?: return LineEnd(ELLIPSIS, isCut = true)
    val mark = marks.last()?.text ?: ELLIPSIS.takeIf { isClampedHere }
    return LineEnd(mark, isCut = mark != null)
  }
}
