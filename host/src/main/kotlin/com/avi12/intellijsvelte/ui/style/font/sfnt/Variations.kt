package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val SHARED_POINTS = 0x8000
private const val COUNT_MASK = 0x0FFF
private const val OWN_PEAK = 0x8000
private const val HAS_ENDS = 0x4000
private const val OWN_POINTS = 0x2000
private const val WORDS = 0x80
private const val RUN_MASK = 0x7F
private const val ZEROS = 0x80
private const val DELTA_WORDS = 0x40
private const val DELTA_RUN_MASK = 0x3F

/** How far some points of a glyph move at the peak of one change, and how much of it applies where the font is. */
internal class PointMoves(
  val share: Double,
  /** The points that move, null for all of them. */
  val points: IntArray?,
  val across: IntArray,
  val up: IntArray
)

/** Reads the changes of one glyph (`gvar`) for a place on the axes. */
internal class VariationReader(
  private val place: DoubleArray,
  /** The peaks several glyphs share, by their number. */
  private val shared: List<DoubleArray>
) {
  private class Change(
    val size: Int,
    val share: Double,
    val hasPoints: Boolean
  )

  /** The moves of a glyph of [count] points; those of no effect here are left out. */
  fun read(
    data: ByteBuffer,
    count: Int
  ): List<PointMoves> {
    val flags = data.word()
    val start = data.word()
    val changes = List(flags and COUNT_MASK) { readChange(data) }
    data.position(start)
    val common = data.takeIf { flags and SHARED_POINTS != 0 }?.let(::readPoints)
    return changes.mapNotNull { change ->
      val next = data.position() + change.size
      val moves = change.takeIf { it.share != 0.0 }?.let { readMoves(data, it, common, count) }
      data.position(next)
      moves
    }
  }

  private fun readMoves(
    data: ByteBuffer,
    change: Change,
    common: Points?,
    count: Int
  ): PointMoves {
    val points = data.takeIf { change.hasPoints }?.let(::readPoints) ?: common
    val moved = points?.numbers
    val size = moved?.size ?: count
    return PointMoves(change.share, moved, readDeltas(data, size), readDeltas(data, size))
  }

  private fun readChange(data: ByteBuffer): Change {
    val size = data.word()
    val flags = data.word()
    val peak = data.takeIf { flags and OWN_PEAK != 0 }?.let(::readPlace) ?: shared[flags and COUNT_MASK]
    val ends = data.takeIf { flags and HAS_ENDS != 0 }?.let { readPlace(it) to readPlace(it) }
    return Change(size, shareAt(peak, ends), flags and OWN_POINTS != 0)
  }

  private fun readPlace(data: ByteBuffer): DoubleArray = DoubleArray(place.size) { data.share() }

  // How much of a change applies: all of it at its peak, none where the font is on another side of an axis
  private fun shareAt(
    peak: DoubleArray,
    ends: Pair<DoubleArray, DoubleArray>?
  ): Double =
    place.indices.fold(1.0) { share, axis ->
      val from = ends?.first?.get(axis) ?: minOf(0.0, peak[axis])
      val to = ends?.second?.get(axis) ?: maxOf(0.0, peak[axis])
      share * shareOn(place[axis], from, peak[axis], to)
    }

  private fun shareOn(
    at: Double,
    from: Double,
    peak: Double,
    to: Double
  ): Double =
    when {
      peak == 0.0 || at == peak -> 1.0
      at <= from || at >= to -> 0.0
      at < peak -> (at - from) / (peak - from)
      else -> (to - at) / (to - peak)
    }

  /** The numbers of the points a change moves, null inside for all of them. */
  private class Points(
    val numbers: IntArray?
  )

  private fun readPoints(data: ByteBuffer): Points {
    val first = data.byte()
    val isLong = first and WORDS != 0
    val rest = data.takeIf { isLong }?.byte()
    val count = rest?.let { ((first and RUN_MASK) shl Byte.SIZE_BITS) + it } ?: first
    val numbers = ArrayList<Int>(count)
    var last = 0
    var isLeft = count > 0
    while (isLeft) {
      val run = data.byte()
      val isWords = run and WORDS != 0
      repeat((run and RUN_MASK) + 1) {
        last += data.takeIf { isWords }?.word() ?: data.byte()
        numbers.add(last)
      }
      isLeft = numbers.size < count
    }
    return Points(numbers.toIntArray().takeIf { count > 0 })
  }

  private fun readDeltas(
    data: ByteBuffer,
    count: Int
  ): IntArray {
    val deltas = ArrayList<Int>(count)
    var isLeft = count > 0
    while (isLeft) {
      val run = data.byte()
      val isZero = run and ZEROS != 0
      val isWords = run and DELTA_WORDS != 0
      repeat((run and DELTA_RUN_MASK) + 1) {
        deltas.add(
          when {
            isZero -> 0
            isWords -> data.getShort().toInt()
            else -> data.get().toInt()
          }
        )
      }
      isLeft = deltas.size < count
    }
    return deltas.toIntArray()
  }
}
