package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Image
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import java.awt.geom.RoundRectangle2D
import kotlin.math.floor

private const val SMALLEST_TILE = 1.0

private data class Size(
  val width: Double,
  val height: Double
)

/** The background color and the `background-image` layers of a box, clipped to its rounded corners. */
internal object BackgroundPainter {
  fun paint(
    g: Graphics2D,
    box: Rectangle,
    radius: Double,
    color: Int?,
    layers: List<BackgroundLayer>
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR)
      val outline =
        RoundRectangle2D.Double(
          box.x.toDouble(),
          box.y.toDouble(),
          box.width.toDouble(),
          box.height.toDouble(),
          radius * 2,
          radius * 2
        )
      val isColorSet = color != null
      if (isColorSet) {
        pen.color = Color(color, true)
        pen.fill(outline)
      }
      pen.clip(outline)
      // The first layer of the list is on top
      layers.asReversed().forEach { tiles(pen, box, it) }
    } finally {
      pen.dispose()
    }
  }

  private fun tiles(
    g: Graphics2D,
    box: Rectangle,
    layer: BackgroundLayer
  ) {
    val size = sizeOf(layer, box)
    val isWidthSMALLESTTILE = size.width < SMALLEST_TILE || size.height < SMALLEST_TILE
    if (isWidthSMALLESTTILE) {
      return
    }
    // A share places the same share of the picture on that share of the box
    val offsetX = layer.position.x.of(box.width - size.width, scaled(1.0))
    val offsetY = layer.position.y.of(box.height - size.height, scaled(1.0))
    val lefts = starts(offsetX, size.width, box.width, layer.tiling.isAcross)
    val tops = starts(offsetY, size.height, box.height, layer.tiling.isDown)
    for (left in lefts) {
      for (top in tops) {
        tile(g, layer.image, Rectangle2D.Double(box.x + left, box.y + top, size.width, size.height))
      }
    }
  }

  private fun starts(
    first: Double,
    length: Double,
    whole: Int,
    isRepeating: Boolean
  ): List<Double> {
    if (!isRepeating) {
      return listOf(first)
    }
    val start = first - length * floor(first / length + 1)
    return generateSequence(start) { it + length }
      .takeWhile { it < whole }
      .filter { it + length > 0 }
      .toList()
  }

  private fun sizeOf(
    layer: BackgroundLayer,
    box: Rectangle
  ): Size {
    // A gradient has no size of its own, so what is `auto` is the box's
    val bitmap = (layer.image as? BackgroundImage.Picture)?.bitmap()
    val own =
      bitmap?.let { Size(scaled(it.width.toDouble()), scaled(it.height.toDouble())) }
        ?: Size(box.width.toDouble(), box.height.toDouble())
    val across = box.width / own.width
    val down = box.height / own.height

    fun times(by: Double) = Size(own.width * by, own.height * by)

    return when (val size = layer.size) {
      BackgroundSize.Cover -> {
        times(maxOf(across, down))
      }

      BackgroundSize.Contain -> {
        times(minOf(across, down))
      }

      is BackgroundSize.Sides -> {
        val width = size.width?.of(box.width.toDouble(), scaled(1.0))
        val height = size.height?.of(box.height.toDouble(), scaled(1.0))
        // A picture with one side written keeps its shape
        val keptWidth = height?.takeIf { bitmap != null }?.let { own.width * it / own.height }
        val keptHeight = width?.takeIf { bitmap != null }?.let { own.height * it / own.width }
        Size(width ?: keptWidth ?: own.width, height ?: keptHeight ?: own.height)
      }
    }
  }

  private fun tile(
    g: Graphics2D,
    image: BackgroundImage,
    area: Rectangle2D
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.clip(area)
      when (image) {
        is BackgroundImage.Linear -> {
          pen.paint = GradientPaints.linear(image, area)
          pen.fill(area)
        }

        is BackgroundImage.Radial -> {
          pen.paint = GradientPaints.radial(image, area)
          pen.fill(area)
        }

        is BackgroundImage.Conic -> {
          draw(pen, ConicPicture.draw(image, area.width, area.height), area)
        }

        is BackgroundImage.Picture -> {
          image.bitmap()?.let { draw(pen, it, area) }
        }
      }
    } finally {
      pen.dispose()
    }
  }

  private fun draw(
    g: Graphics2D,
    picture: Image,
    area: Rectangle2D
  ) {
    g.translate(area.x, area.y)
    g.scale(area.width / picture.getWidth(null), area.height / picture.getHeight(null))
    g.drawImage(picture, 0, 0, null)
  }
}
