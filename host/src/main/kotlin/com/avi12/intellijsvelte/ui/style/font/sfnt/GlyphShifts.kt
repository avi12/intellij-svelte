package com.avi12.intellijsvelte.ui.style.font.sfnt

/** How far every point of a glyph moves: those a change names, and those between them on the same contour. */
internal class GlyphShifts(
  count: Int
) {
  val across = DoubleArray(count)
  val up = DoubleArray(count)

  /**
   * Adds one change. The points of [outline] a change leaves out follow the named ones around them; a glyph made of
   * others has no outline, and its parts move on their own.
   */
  fun add(
    moves: PointMoves,
    outline: Outline?
  ) {
    val points = moves.points ?: across.indices.toList().toIntArray()
    val named = BooleanArray(across.size)
    val (rightward, upward) = DoubleArray(across.size) to DoubleArray(across.size)
    points.forEachIndexed { index, point ->
      val isPoint = point in named.indices
      if (isPoint) {
        named[point] = true
        rightward[point] = moves.across[index].toDouble()
        upward[point] = moves.up[index].toDouble()
      }
    }
    val isPartial = moves.points != null
    outline?.takeIf { isPartial }?.let {
      follow(it.across, rightward, named, it.ends)
      follow(it.up, upward, named, it.ends)
    }
    for (point in across.indices) {
      across[point] += rightward[point] * moves.share
      up[point] += upward[point] * moves.share
    }
  }

  private fun follow(
    places: DoubleArray,
    shifts: DoubleArray,
    named: BooleanArray,
    ends: IntArray
  ) {
    ends.forEachIndexed { index, end ->
      val start = ends.getOrNull(index - 1)?.plus(1) ?: 0
      val own = (start..end).filter { named[it] }
      own.forEachIndexed { place, point ->
        val next = own[(place + 1) % own.size]
        between(point, next, start..end).forEach { shifts[it] = shiftOf(places, shifts, it, point to next) }
      }
    }
  }

  // The points after one and before another, around the end of the contour when that is where they are
  private fun between(
    from: Int,
    to: Int,
    contour: IntRange
  ): List<Int> {
    val isAround = to <= from
    val straight = ((from + 1) until to).toList()
    return (((from + 1)..contour.last) + (contour.first until to)).takeIf { isAround } ?: straight
  }

  // Between its neighbors a point moves by its share of the way, outside them as the nearer one does
  private fun shiftOf(
    places: DoubleArray,
    shifts: DoubleArray,
    point: Int,
    neighbors: Pair<Int, Int>
  ): Double {
    val (low, high) = neighbors.toList().sortedBy { places[it] }
    val isLevel = places[low] == places[high]
    return when {
      isLevel -> shifts[low].takeIf { shifts[low] == shifts[high] } ?: 0.0
      places[point] <= places[low] -> shifts[low]
      places[point] >= places[high] -> shifts[high]
      else -> shifts[low] + (shifts[high] - shifts[low]) * (places[point] - places[low]) / (places[high] - places[low])
    }
  }
}
