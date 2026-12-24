package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.text.BidiRule
import com.avi12.intellijsvelte.ui.text.lines.FlowSetup
import com.avi12.intellijsvelte.ui.text.lines.Flowing
import com.avi12.intellijsvelte.ui.text.lines.Initial
import com.avi12.intellijsvelte.ui.text.lines.LineHeights
import com.avi12.intellijsvelte.ui.text.lines.PlacedText
import com.avi12.intellijsvelte.ui.text.lines.Spacing
import com.avi12.intellijsvelte.ui.text.lines.TextFlow
import com.avi12.intellijsvelte.ui.text.paint.DecorationBand
import com.avi12.intellijsvelte.ui.text.paint.TextPainter
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Graphics2D
import java.awt.font.FontRenderContext
import java.text.Bidi
import kotlin.math.ceil

/**
 * A component's text as its style shapes it: how large it is at a width, and how it is drawn. A vertical text is laid
 * out as one that runs across and turned, so its width is the height of its lines.
 */
internal class StyledText(
  private val source: TextSource,
  private val context: FontRenderContext,
  /** Whether the component itself runs from the right. */
  isRightToLeft: Boolean
) : DrawnText {
  private val style = source.style.text
  private val rules = style.lines
  private val pixel = JBUI.scale(1f).toDouble()
  private val writing = style.writing

  override val isVertical = writing != null
  private val isFromRight = guessedDirection() ?: isRightToLeft

  private val heights =
    LineHeights(
      source.font,
      context,
      source.lineHeight.takeIf { source.style.effects.lineHeight != null },
      style.ornaments.emphasis,
      DecorationBand.reachOf(style.ornaments.decoration, source.font, context, writing != null)
    )
  private val initial: Initial? = initialOf()
  private val flow: TextFlow = flowOf()
  private var last: Pair<Double, PlacedText>? = null

  /** Its lines beside what floats, null for a text that stays one box there. */
  val beside = BesideText.of(source, flow, initial)

  override val naturalWidth: Double
    get() =
      if (isVertical) {
        flow.natural.height
      } else {
        flow.natural.width
      }

  override fun widthAt(height: Double): Double? = placedAt(height).height.takeIf { isVertical }

  override val narrowestWidth: Double
    get() =
      if (isVertical) {
        flow.natural.height
      } else {
        flow.narrowest
      }

  override val naturalHeight: Double
    get() =
      if (isVertical) {
        flow.natural.width
      } else {
        flow.natural.height
      }

  override fun heightAt(width: Double): Double =
    if (isVertical) {
      flow.natural.width
    } else {
      placedAt(width).height
    }

  override fun baselineAt(
    width: Double,
    isLast: Boolean
  ): Double? {
    val placed = placedAt(width)
    val line = placed.lines.last().takeIf { isLast } ?: placed.lines.first()
    return (line.top + line.baseline * line.scale - placed.trimmedTop).takeIf { !isVertical }
  }

  override val isFilling: Boolean
    get() = writing != null || rules.fit != null || rules.lastAlign != null || beside?.free != null

  override fun isCutAt(width: Double): Boolean {
    val placed = beside?.at(width) ?: placedAt(width)
    return placed.isCut || placed.lines.any { it.width > width + 1 }
  }

  override fun paint(
    g: Graphics2D,
    width: Double,
    height: Double,
    color: Color
  ) {
    val painter = TextPainter(style.ornaments, color, isVertical)
    val isAcross = writing == null
    if (isAcross) {
      painter.paint(g, beside?.at(width) ?: placedAt(width), initial)
      return
    }
    val placed = TextTurn.ordered(placedAt(height), width, writing)
    TextTurn.paint(g, width, height, writing) { pen -> painter.paint(pen, placed, initial) }
  }

  private fun placedAt(width: Double): PlacedText {
    last?.takeIf { it.first == width }?.let { return it.second }
    return flow.at(width).also { last = width to it }
  }

  // `plaintext` runs the way its first letter does
  private fun guessedDirection(): Boolean? {
    val isGuessed = style.bidi == BidiRule.PLAINTEXT
    return (!Bidi(source.text, Bidi.DIRECTION_DEFAULT_LEFT_TO_RIGHT).baseIsLeftToRight()).takeIf { isGuessed }
  }

  private fun initialOf(): Initial? {
    val letter =
      source.style
        .part(Part.FIRST_LETTER)
        .text.initialLetter ?: return null
    val first = source.initial.takeIf { it.isNotEmpty() } ?: return null
    return Initial.of(first.joinToString("") { it.text }, first.last().look, letter, heights, context)
  }

  // The first line is found in its own look, and the text then laid out with that much of it
  private fun flowOf(): TextFlow {
    val setup = setupOf()
    if (!source.hasFirstLine) {
      return TextFlow(source.letters(), setup, initial)
    }
    val probe = TextFlow(source.letters(firstLine = Int.MAX_VALUE), setup, initial)
    return TextFlow(
      source.letters(
        firstLine =
          probe.natural.lines
            .first()
            .span.end
      ),
      setup
    )
  }

  private fun setupOf(): FlowSetup {
    val spacing =
      Spacing(
        word = rules.wordSpacing?.on(LengthBasis(source.font.size2D.toDouble(), pixel)) ?: 0.0,
        tab = rules.tab?.length?.on(LengthBasis(null, pixel)),
        tabSpaces = rules.tab?.spaces ?: Spacing().tabSpaces,
        autospace = rules.autospace,
        trim = rules.spacingTrim
      )
    val flowing = Flowing(isFromRight, style.bidi?.isOverride == true, style.uprightRule())
    return FlowSetup(rules, heights, spacing, flowing, source.style.lineAlign(), source.locale)
  }

  companion object {
    /** A whole number of pixels that holds [length]. */
    fun whole(length: Double): Int = ceil(length - ROUNDING).toInt()

    private const val ROUNDING = 0.001
  }
}
