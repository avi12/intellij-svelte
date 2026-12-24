package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import java.awt.geom.Rectangle2D

/** Nearer the eye than this, a point is behind it. */
private const val NEAREST = 0.01
private const val HALF_PIXEL = 0.5
private const val LAST = 3

/** A corner before it is divided by how far it is from the eye. */
private class Seen(
  val x: Double,
  val y: Double,
  val far: Double
) {
  /** Where the line to [other] comes before the eye. */
  fun meeting(other: Seen): Seen {
    val share = (NEAREST - far) / (other.far - far)
    return Seen(x + (other.x - x) * share, y + (other.y - y) * share, NEAREST)
  }
}

/** Puts a picture of a plane where [matrix] says it is, in perspective. */
internal class Projection(
  private val matrix: Matrix4
) {
  private fun seen(
    x: Double,
    y: Double
  ): Seen {
    fun row(index: Int) = matrix.at(index, 0) * x + matrix.at(index, 1) * y + matrix.at(index, LAST)
    return Seen(row(0), row(1), row(LAST))
  }

  /** All of the picture that is before the eye, null when none of it is. */
  fun boundsOf(area: Rectangle2D): Rectangle2D? {
    val corners =
      listOf(
        seen(area.minX, area.minY),
        seen(area.maxX, area.minY),
        seen(area.maxX, area.maxY),
        seen(area.minX, area.maxY)
      )
    val shown =
      corners.flatMapIndexed { index, corner ->
        val next = corners[(index + 1) % corners.size]
        val isBefore = corner.far >= NEAREST
        val isCrossing = isBefore != (next.far >= NEAREST)
        listOfNotNull(corner.takeIf { isBefore }, corner.takeIf { isCrossing }?.meeting(next))
      }
    if (shown.isEmpty()) {
      return null
    }
    val across = shown.map { it.x / it.far }
    val down = shown.map { it.y / it.far }
    return Rectangle2D.Double(across.min(), down.min(), across.max() - across.min(), down.max() - down.min())
  }

  /** Draws [picture] into [target], each of its pixels blended from the four nearest of the picture. */
  fun draw(
    picture: AlphaLayer,
    target: AlphaLayer
  ) {
    val back = WayBack(matrix)
    val pixels = target.read()
    val sample = Sampler(picture)
    for (row in 0 until target.height) {
      val down = target.area.y + (row + HALF_PIXEL) / target.density
      for (column in 0 until target.width) {
        val across = target.area.x + (column + HALF_PIXEL) / target.density
        val far = back.row(2, across, down)
        // Beyond the horizon the plane is behind the eye
        val isSeen = far > 0
        if (isSeen) {
          pixels[row * target.width + column] =
            sample.at(back.row(0, across, down) / far, back.row(1, across, down) / far)
        }
      }
    }
    target.write(pixels)
  }
}

/** From the screen back to the plane: the cofactors of the nine numbers that take the plane to the screen. */
private class WayBack(
  matrix: Matrix4
) {
  private val cells =
    listOf(0, 1, LAST).map { row -> doubleArrayOf(matrix.at(row, 0), matrix.at(row, 1), matrix.at(row, LAST)) }
  private val determinant = cells.indices.sumOf { cells[0][it] * cofactor(0, it) }
  private val sign = (-1).takeIf { determinant < 0 } ?: 1
  private val rows = List(cells.size) { row -> DoubleArray(cells.size) { sign * cofactor(it, row) } }

  private fun cofactor(
    row: Int,
    column: Int
  ): Double {
    val above = (row + 1) % cells.size
    val below = (row + 2) % cells.size
    val left = (column + 1) % cells.size
    val right = (column + 2) % cells.size
    return cells[above][left] * cells[below][right] - cells[above][right] * cells[below][left]
  }

  /** One of the three numbers of a point of the plane: across, down, and what both are divided by. */
  fun row(
    index: Int,
    x: Double,
    y: Double
  ) = rows[index][0] * x + rows[index][1] * y + rows[index][2]
}
