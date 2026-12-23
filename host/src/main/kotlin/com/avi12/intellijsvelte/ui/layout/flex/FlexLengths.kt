package com.avi12.intellijsvelte.ui.layout.flex

import kotlin.math.abs
import kotlin.math.roundToInt

/** One child while its line is being fitted. */
private class Flexing(
  val item: FlexItem,
  val factor: Double
) {
  var target = item.hypothetical.toDouble()
  var isFrozen = item.isCollapsed || factor == 0.0
}

/**
 * The main size of each child of a line that has [room] pixels for them, margins and gaps left out: CSS's "resolving
 * flexible lengths". Children grow from their base by `flex-grow`, or shrink by `flex-shrink` times their base, each
 * no further than its least and its most; what one cannot take goes to the others. The whole pixels add up.
 */
internal fun flexLengths(
  items: List<FlexItem>,
  room: Int
): List<Int> {
  val isGrowing = items.sumOf { it.hypothetical } < room
  val flexing = items.map { Flexing(it, (it.grow.takeIf { _ -> isGrowing } ?: it.shrink).coerceAtLeast(0.0)) }
  for (one in flexing) {
    val held = one.item.hypothetical - one.item.base
    val isHeldBack = (held < 0 && isGrowing) || (held > 0 && !isGrowing)
    one.isFrozen = one.isFrozen || isHeldBack
  }
  val first = spare(flexing, room)
  while (flexing.any { !it.isFrozen }) {
    share(flexing.filter { !it.isFrozen }, openSpace(flexing, room, first), isGrowing)
  }
  return wholePixels(flexing.map { it.target })
}

private fun spare(
  flexing: List<Flexing>,
  room: Int
): Double = room - flexing.sumOf { it.target.takeIf { _ -> it.isFrozen } ?: it.item.base.toDouble() }

// Factors that add up to less than one take only that part of the space
private fun openSpace(
  flexing: List<Flexing>,
  room: Int,
  first: Double
): Double {
  val now = spare(flexing, room)
  val factors = flexing.filter { !it.isFrozen }.sumOf { it.factor }
  val part = first * factors
  return part.takeIf { factors < 1 && abs(part) < abs(now) } ?: now
}

// Shares the space once, and freezes who went past its least or its most (or everyone when nobody did)
private fun share(
  open: List<Flexing>,
  space: Double,
  isGrowing: Boolean
) {
  fun weightOf(one: Flexing) = one.factor * (1.0.takeIf { isGrowing } ?: one.item.base.toDouble())
  val weights = open.sumOf(::weightOf)
  var violation = 0.0
  val bent =
    open.map { one ->
      val wanted = one.item.base + (space * weightOf(one) / weights).takeIf { weights > 0 }.orZero()
      one.target = wanted.coerceAtMost(one.item.most.toDouble()).coerceAtLeast(one.item.least.toDouble())
      (one.target - wanted).also { violation += it }
    }
  open.forEachIndexed { index, one ->
    one.isFrozen =
      when {
        abs(violation) < TINY -> true
        violation > 0 -> bent[index] > 0
        else -> bent[index] < 0
      }
  }
}

private fun Double?.orZero() = this ?: 0.0

/** Lengths to whole pixels, so that the edges, and not each length, are rounded: they add up to the rounded sum. */
internal fun wholePixels(lengths: List<Double>): List<Int> {
  var end = 0.0
  var before = 0
  return lengths.map { length ->
    end += length
    val edge = end.roundToInt()
    (edge - before).also { before = edge }
  }
}

private const val TINY = 1e-6
