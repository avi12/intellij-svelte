package com.avi12.intellijsvelte.ui.paint.space

import java.awt.geom.AffineTransform
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

private const val SIDE = 4
private const val LAST = 3
private const val CELLS = 16
private const val CLOSE = 1e-9

// Where the cells of a matrix are, column by column
private const val PERSPECTIVE_CELL = 11
private const val MOVE_X = 12
private const val MOVE_Y = 13
private const val MOVE_Z = 14
private val PLANE_CELLS = listOf(0, 1, SIDE, SIDE + 1, MOVE_X, MOVE_Y)

/** A transform of space, as `matrix3d()` writes it: sixteen numbers, column by column. */
internal class Matrix4(
  private val cells: DoubleArray
) {
  fun at(
    row: Int,
    column: Int
  ): Double = cells[column * SIDE + row]

  /** This transform of what [inner] gives. */
  operator fun times(inner: Matrix4) =
    Matrix4(
      DoubleArray(CELLS) { cell ->
        val row = cell % SIDE
        val column = cell / SIDE
        (0 until SIDE).sumOf { at(row, it) * inner.at(it, column) }
      }
    )

  /** The transform of the plane, null when it needs a perspective, which no affine one has. */
  fun flat(): AffineTransform? {
    val isFlat = isClose(at(LAST, 0), 0.0) && isClose(at(LAST, 1), 0.0) && isClose(at(LAST, LAST), 1.0)
    return AffineTransform(at(0, 0), at(1, 0), at(0, 1), at(1, 1), at(0, LAST), at(1, LAST)).takeIf { isFlat }
  }

  /** Whether the back of the plane is what the eye sees. */
  val isTurnedAway: Boolean
    get() {
      val space = listOf(0, 1, 2, LAST)
      val plane = listOf(0, 1, LAST)
      return determinant(plane, plane) * determinant(space, space) < 0
    }

  /** How near the eye a point of the plane is, for what is painted over what. */
  fun depthOf(
    x: Double,
    y: Double
  ): Double {
    val far = at(LAST, 0) * x + at(LAST, 1) * y + at(LAST, LAST)
    return (at(2, 0) * x + at(2, 1) * y + at(2, LAST)) / far
  }

  private fun determinant(
    rows: List<Int>,
    columns: List<Int>
  ): Double {
    val isSingle = rows.size == 1
    if (isSingle) {
      return at(rows.first(), columns.first())
    }
    return columns.indices.sumOf { index ->
      val sign = 1 - 2 * (index % 2)
      sign * at(rows.first(), columns[index]) * determinant(rows.drop(1), columns.filterIndexed { i, _ -> i != index })
    }
  }

  companion object {
    private fun isClose(
      one: Double,
      other: Double
    ) = abs(one - other) < CLOSE

    private fun of(change: (DoubleArray) -> Unit) =
      Matrix4(DoubleArray(CELLS) { cell -> 1.0.takeIf { cell % (SIDE + 1) == 0 } ?: 0.0 }.also(change))

    val NONE = of { }

    fun translation(
      x: Double,
      y: Double,
      z: Double = 0.0
    ) = of {
      it[MOVE_X] = x
      it[MOVE_Y] = y
      it[MOVE_Z] = z
    }

    fun scale(
      x: Double,
      y: Double,
      z: Double
    ) = of {
      it[0] = x
      it[SIDE + 1] = y
      it[2 * (SIDE + 1)] = z
    }

    fun skew(
      degreesX: Double,
      degreesY: Double
    ) = of {
      it[1] = tan(Math.toRadians(degreesY))
      it[SIDE] = tan(Math.toRadians(degreesX))
    }

    /** What the eye sees from [distance]: the farther a point, the nearer the middle. */
    fun perspective(distance: Double) = of { it[PERSPECTIVE_CELL] = -1 / distance }

    /** Around the axis from the middle to a point; an axis with no direction turns nothing. */
    fun rotation(
      x: Double,
      y: Double,
      z: Double,
      degrees: Double
    ): Matrix4 {
      val length = sqrt(x * x + y * y + z * z)
      val isNowhere = length == 0.0
      if (isNowhere) {
        return NONE
      }
      val axis = listOf(x / length, y / length, z / length)
      val turn = Math.toRadians(degrees)
      val near = cos(turn)
      val far = sin(turn)
      return of { cells ->
        for (row in axis.indices) {
          for (column in axis.indices) {
            val same = near.takeIf { row == column } ?: 0.0
            cells[column * SIDE + row] = axis[row] * axis[column] * (1 - near) + same + far * crossOf(axis, row, column)
          }
        }
      }
    }

    // The part of a turn that goes around the axis: the cross product with it
    private fun crossOf(
      axis: List<Double>,
      row: Int,
      column: Int
    ): Double {
      val isSame = row == column
      if (isSame) {
        return 0.0
      }
      val third = axis.size - row - column
      val isForward = (row + 1) % axis.size == column
      return (-axis[third]).takeIf { isForward } ?: axis[third]
    }

    /** Six numbers of the plane or sixteen of space; the lengths among them are CSS pixels, [pixel] long each. */
    fun written(
      values: List<Double>,
      pixel: Double
    ): Matrix4 {
      val isSpatial = values.size == CELLS
      if (isSpatial) {
        return spatial(values, pixel)
      }
      return of { cells ->
        PLANE_CELLS.zip(values) { cell, value -> cells[cell] = value }
        cells[MOVE_X] *= pixel
        cells[MOVE_Y] *= pixel
      }
    }

    private fun spatial(
      values: List<Double>,
      pixel: Double
    ): Matrix4 {
      val cells = values.toDoubleArray()
      for (cell in listOf(MOVE_X, MOVE_Y, MOVE_Z)) {
        cells[cell] *= pixel
      }
      for (cell in listOf(LAST, SIDE + LAST, PERSPECTIVE_CELL)) {
        cells[cell] /= pixel
      }
      return Matrix4(cells)
    }
  }
}
