package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.length.CssCall
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.position.AxisInsets
import com.avi12.intellijsvelte.ui.style.position.Flip
import com.avi12.intellijsvelte.ui.style.position.Insets
import com.avi12.intellijsvelte.ui.style.position.PositionArea

/** The words that change places when an axis is mirrored. */
private val OPPOSITES =
  listOf("left" to "right", "top" to "bottom", "start" to "end", "self-start" to "self-end")
    .flatMap { (one, other) -> listOf(one to other, other to one) }
    .toMap()

/** The words that change places when the axes do. */
private val TURNED =
  listOf("left" to "top", "right" to "bottom", "width" to "height")
    .flatMap { (one, other) -> listOf(one to other, other to one) }
    .toMap()

private val ALIGN_OPPOSITES =
  listOf(
    AlignKeyword.START to AlignKeyword.END,
    AlignKeyword.FLEX_START to AlignKeyword.FLEX_END,
    AlignKeyword.SELF_START to AlignKeyword.SELF_END,
    AlignKeyword.LEFT to AlignKeyword.RIGHT
  ).flatMap { (one, other) -> listOf(one to other, other to one) }.toMap()

private const val FULL = 100.0

/** The style mirrored as `flip-x`, `flip-y` or `flip-start` does: insets, margins, sizes, alignment and area alike. */
internal fun Style.flipped(flip: Flip): Style =
  when (flip) {
    Flip.ACROSS -> mirrored(isAcross = true)
    Flip.DOWN -> mirrored(isAcross = false)
    Flip.AXES -> turned()
  }

private fun Style.mirrored(isAcross: Boolean): Style {
  val insets = placement.insets
  val anchoring = placement.anchoring
  val area = anchoring.area
  return copy(
    margin =
      if (isAcross) {
        margin.copy(
          left = margin.right,
          right = margin.left
        )
      } else {
        margin.copy(top = margin.bottom, bottom = margin.top)
      },
    box = box.copy(margin = box.margin.mirrored(isAcross)),
    alignment =
      if (isAcross) {
        alignment.copy(justifySelf = alignment.justifySelf?.opposite())
      } else {
        alignment.copy(alignSelf = alignment.alignSelf?.opposite())
      },
    placement =
      placement.copy(
        insets =
          if (isAcross) {
            insets.copy(across = insets.across.swapped().mapped(OPPOSITES, isMirrored = true))
          } else {
            insets.copy(down = insets.down.swapped().mapped(OPPOSITES, isMirrored = true))
          },
        anchoring =
          anchoring.copy(
            area =
              when {
                isAcross -> area?.copy(across = area.across.swapped())
                else -> area?.copy(down = area.down.swapped())
              }
          )
      )
  )
}

private fun Style.turned(): Style {
  val insets = placement.insets
  return copy(
    margin = Edges(margin.left, margin.bottom, margin.right, margin.top),
    width = height,
    height = width,
    widthPercent = null,
    minWidth = minHeight,
    minHeight = minWidth,
    maxWidth = maxHeight,
    maxHeight = maxWidth,
    box =
      box.copy(
        width = box.height,
        height = box.width,
        margin = BySide(box.margin.left, box.margin.bottom, box.margin.right, box.margin.top)
      ),
    alignment = alignment.copy(alignSelf = alignment.justifySelf, justifySelf = alignment.alignSelf),
    placement =
      placement.copy(
        insets = Insets(across = insets.down.mapped(TURNED), down = insets.across.mapped(TURNED)),
        anchoring = placement.anchoring.copy(area = placement.anchoring.area?.let { PositionArea(it.across, it.down) })
      )
  )
}

private fun <T> BySide<T>.mirrored(isAcross: Boolean) =
  when {
    isAcross -> BySide(top, left, bottom, right)
    else -> BySide(bottom, right, top, left)
  }

private fun Align.opposite() = copy(keyword = ALIGN_OPPOSITES[keyword] ?: keyword)

private fun AxisInsets.mapped(
  words: Map<String, String>,
  isMirrored: Boolean = false
) = AxisInsets(before?.withWords(words, isMirrored), after?.withWords(words, isMirrored))

// `anchor(--tip bottom)` mirrored is `anchor(--tip top)`, and 20% of it is 80%
private fun Length.withWords(
  words: Map<String, String>,
  isMirrored: Boolean
): Length? =
  answered { call ->
    val argument =
      call.argument.split(' ').joinToString(" ") { written ->
        val word = written.removeSuffix(",")
        val share =
          word
            .removeSuffix(
              "%"
            ).takeIf { it != word && isMirrored && call.name == "anchor" }
            ?.toDoubleOrNull()
        val turned = words[word] ?: share?.let { "${FULL - it}%" } ?: word
        turned + written.removePrefix(word)
      }
    Length.Asked(CssCall(call.name, argument))
  }
