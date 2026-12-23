package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.style.length.CssCall
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import java.awt.Rectangle

private const val ANCHOR = "anchor"
private const val ANCHOR_SIZE = "anchor-size"
private const val NAME_PREFIX = "--"
private const val FULL = 100.0

/** How far along its axis each side is, in percent: an axis starts at the left or at the top. */
private val SIDES =
  mapOf(
    "left" to 0.0,
    "top" to 0.0,
    "start" to 0.0,
    "self-start" to 0.0,
    "center" to FULL / 2,
    "right" to FULL,
    "bottom" to FULL,
    "end" to FULL,
    "self-end" to FULL
  )

/** What `anchor(--tip bottom, 10px)` asks: of which element, for what, and what stands in when there is no such element. */
private class AnchorCall(
  call: CssCall
) {
  private val words =
    call.arguments
      .firstOrNull()
      .orEmpty()
      .split(' ')
  val name = words.firstOrNull { it.startsWith(NAME_PREFIX) }
  val word = words.lastOrNull { !it.startsWith(NAME_PREFIX) }.orEmpty()
  val instead = call.arguments.getOrNull(1)?.let(Length::read)
}

/** Answers the lengths of a positioned element that are measured on another one. [anchorOf] takes null for its default. */
internal class AnchorLengths(
  private val pixel: Double,
  private val anchorOf: (String?) -> Rectangle?
) {
  /**
   * An inset along one axis of [block]: `anchor(bottom)` in `top` is how far the anchor's bottom is below the block's top.
   * [isAfter] is whether the inset is `bottom` or `right`.
   */
  fun inset(
    length: Length?,
    block: Stretch,
    isAcross: Boolean,
    isAfter: Boolean
  ): Double? {
    val basis =
      LengthBasis(block.length.toDouble(), pixel) { call ->
        val asked = AnchorCall(call)
        val anchor = anchorOf(asked.name)
        val edge = anchor?.takeIf { call.name == ANCHOR }?.let { edgeOf(it.along(isAcross), asked.word, isAfter) }
        val distance =
          edge?.let {
            when {
              isAfter -> block.start + block.length - it
              else -> it - block.start
            }
          }
        distance ?: anchor?.takeIf { call.name == ANCHOR_SIZE }?.sizeOf(asked.word) ?: asked.instead?.let {
          inset(it, block, isAcross, isAfter)
        }
      }
    return length?.on(basis)
  }

  /** [length] with every `anchor-size()` in it worked out, or null when one has no answer. */
  fun settled(length: Length): Length? =
    length.answered { call ->
      val asked = AnchorCall(call)
      val size = anchorOf(asked.name)?.takeIf { call.name == ANCHOR_SIZE }?.sizeOf(asked.word)
      size?.let { Length.Linear(it / pixel) } ?: asked.instead
    }

  private fun Rectangle.sizeOf(word: String): Double = (height.takeIf { word == "height" } ?: width).toDouble()

  private fun edgeOf(
    anchor: Stretch,
    word: String,
    isAfter: Boolean
  ): Double {
    val inside = FULL.takeIf { isAfter } ?: 0.0
    val sides = SIDES + mapOf("inside" to inside, "outside" to FULL - inside)
    val percent = sides[word] ?: word.removeSuffix("%").toDoubleOrNull() ?: 0.0
    return anchor.start + anchor.length * percent / FULL
  }
}

internal fun Rectangle.along(isAcross: Boolean): Stretch =
  when {
    isAcross -> Stretch(x, width)
    else -> Stretch(y, height)
  }

/** This length with [answer] in place of each function only the layout can tell, or null when one has no answer. */
internal fun Length.answered(answer: (CssCall) -> Length?): Length? =
  when (this) {
    is Length.Asked -> answer(call)
    is Length.Sum -> Length.Sum(parts.map { (factor, part) -> factor to (part.answered(answer) ?: return null) })
    is Length.Worked -> Length.Worked(function, items.map { it.answered(answer) ?: return null })
    is Length.Linear, is Length.Factor -> this
  }

/** Whether the length needs another element to be known. */
internal val Length.isAnchored: Boolean
  get() =
    when (this) {
      is Length.Asked -> call.name == ANCHOR || call.name == ANCHOR_SIZE
      is Length.Sum -> parts.any { it.second.isAnchored }
      is Length.Worked -> items.any { it.isAnchored }
      is Length.Linear, is Length.Factor -> false
    }
