package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.effects.Eye
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.Transform
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D

/** The transforms CSS writes, in the pixels of the component that holds the element. */
internal object ElementSpace {
  /** What `transform` and the properties of its single steps do to an element whose reference box is [box]. */
  fun of(
    transform: Transform,
    box: Rectangle2D
  ): Matrix4 {
    val depth = scaled(transform.depth)
    val origin = placeOf(transform.origin, box)
    val there = Matrix4.translation(origin.x, origin.y, depth)
    val steps = transform.steps.fold(there) { whole, step -> whole * step(step, box) }
    return steps * Matrix4.translation(-origin.x, -origin.y, -depth)
  }

  /** What an eye before a panel, whose box is [box], does to all that is in it. */
  fun of(
    eye: Eye,
    box: Rectangle2D
  ): Matrix4 {
    val origin = placeOf(eye.origin, box)
    val seen = Matrix4.translation(origin.x, origin.y) * Matrix4.perspective(scaled(eye.distance))
    return seen * Matrix4.translation(-origin.x, -origin.y)
  }

  private fun placeOf(
    point: Point,
    box: Rectangle2D
  ) = Point2D.Double(
    box.x + point.x.of(box.width, scaled(1.0)),
    box.y + point.y.of(box.height, scaled(1.0))
  )

  private fun step(
    step: TransformStep,
    box: Rectangle2D
  ): Matrix4 =
    when (step) {
      is TransformStep.Translate -> {
        Matrix4.translation(
          step.x.of(box.width, scaled(1.0)),
          step.y.of(box.height, scaled(1.0)),
          scaled(step.z)
        )
      }

      is TransformStep.Scale -> {
        Matrix4.scale(step.x, step.y, step.z)
      }

      is TransformStep.Rotate -> {
        Matrix4.rotation(0.0, 0.0, 1.0, step.degrees)
      }

      is TransformStep.RotateAround -> {
        Matrix4.rotation(step.x, step.y, step.z, step.degrees)
      }

      is TransformStep.Skew -> {
        Matrix4.skew(step.x, step.y)
      }

      is TransformStep.Perspective -> {
        step.length?.let { Matrix4.perspective(scaled(it)) } ?: Matrix4.NONE
      }

      // Its panel puts the place in its stead before it is painted
      is TransformStep.Along -> {
        Matrix4.NONE
      }

      is TransformStep.Matrix -> {
        Matrix4.written(step.values, scaled(1.0))
      }
    }
}
