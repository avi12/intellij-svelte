package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.Transform
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import java.awt.Rectangle
import java.awt.geom.AffineTransform
import kotlin.math.tan

/** The Java transform of a box's `transform`, in the pixels of the component that holds it. */
internal object Transforms {
  fun of(
    transform: Transform,
    box: Rectangle
  ): AffineTransform {
    val originX = box.x + transform.origin.x.of(box.width.toDouble(), scaled(1.0))
    val originY = box.y + transform.origin.y.of(box.height.toDouble(), scaled(1.0))
    val result = AffineTransform.getTranslateInstance(originX, originY)
    transform.steps.forEach { result.concatenate(step(it, box)) }
    result.translate(-originX, -originY)
    return result
  }

  private fun step(
    step: TransformStep,
    box: Rectangle
  ): AffineTransform =
    when (step) {
      is TransformStep.Translate -> {
        AffineTransform.getTranslateInstance(
          step.x.of(box.width.toDouble(), scaled(1.0)),
          step.y.of(box.height.toDouble(), scaled(1.0))
        )
      }

      is TransformStep.Scale -> {
        AffineTransform.getScaleInstance(step.x, step.y)
      }

      is TransformStep.Rotate -> {
        AffineTransform.getRotateInstance(Math.toRadians(step.degrees))
      }

      is TransformStep.Skew -> {
        AffineTransform(1.0, tan(Math.toRadians(step.y)), tan(Math.toRadians(step.x)), 1.0, 0.0, 0.0)
      }

      is TransformStep.Matrix -> {
        matrix(step.values)
      }
    }

  // The last two numbers are the translation, which is in CSS pixels
  private fun matrix(values: List<Double>): AffineTransform {
    val numbers = values.toDoubleArray()
    for (index in numbers.size - 2 until numbers.size) {
      numbers[index] = scaled(numbers[index])
    }
    return AffineTransform(numbers)
  }
}
