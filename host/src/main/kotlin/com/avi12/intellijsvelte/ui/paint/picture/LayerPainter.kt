package com.avi12.intellijsvelte.ui.paint.picture

import com.avi12.intellijsvelte.ui.paint.box.densityOf
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import com.avi12.intellijsvelte.ui.style.effects.BackgroundSize
import com.avi12.intellijsvelte.ui.style.effects.TileRule
import java.awt.Graphics2D
import java.awt.geom.Rectangle2D
import kotlin.math.floor
import kotlin.math.roundToInt

private const val SMALLEST_TILE = 1.0
private const val FEW_TILES = 12

/** More tiles than this in one direction are the size of a pixel each, which no eye tells apart. */
private const val MOST_TILES = 4000

/** The places of the tiles in one direction, and how long each is. */
private data class Row(
  val starts: List<Double>,
  val length: Double
)

/** Sizes, places and tiles one picture of a background or a mask in the box it is measured in. */
internal class LayerPainter(
  private val pictures: PicturePainter
) {
  /** [origin] is what the picture is placed in, [reach] all that is to be filled. */
  fun paint(
    g: Graphics2D,
    layer: BackgroundLayer,
    origin: Rectangle2D,
    reach: Rectangle2D
  ) {
    val size = sizeOf(layer, origin, densityOf(g))
    val isTooSmall = size.width < SMALLEST_TILE || size.height < SMALLEST_TILE
    if (isTooSmall) {
      return
    }
    // A share places the same share of the picture on that share of the box
    val across =
      row(layer.tiling.across, Span(origin.x, origin.width), Span(reach.x, reach.width), size.width) {
        layer.position.x.of(origin.width - it, scaled(1.0))
      }
    val down =
      row(layer.tiling.down, Span(origin.y, origin.height), Span(reach.y, reach.height), size.height) {
        layer.position.y.of(origin.height - it, scaled(1.0))
      }
    val draw = drawingOf(g, layer.image, Rectangle2D.Double(0.0, 0.0, across.length, down.length), across, down)
    for (left in across.starts) {
      for (top in down.starts) {
        val tile = Rectangle2D.Double(left, top, across.length, down.length)
        val pen = g.create() as Graphics2D
        try {
          pen.clip(tile)
          draw(pen, tile)
        } finally {
          pen.dispose()
        }
      }
    }
  }

  // Many tiles are copies of one: working a gradient out for each takes far longer than drawing its pixels again
  private fun drawingOf(
    g: Graphics2D,
    image: BackgroundImage,
    tile: Rectangle2D,
    across: Row,
    down: Row
  ): (Graphics2D, Rectangle2D) -> Unit {
    val isFew = across.starts.size * down.starts.size <= FEW_TILES
    if (isFew) {
      return { pen, place -> pictures.draw(pen, image, place) }
    }
    val stamp = AlphaLayer(tile, densityOf(g))
    stamp.fill { pictures.draw(it, image, tile) }
    return { pen, place -> stamp.draw(pen, place.x, place.y) }
  }

  private data class Span(
    val start: Double,
    val length: Double
  ) {
    val end: Double
      get() = start + length
  }

  private fun row(
    rule: TileRule,
    origin: Span,
    reach: Span,
    length: Double,
    placeOf: (Double) -> Double
  ): Row {
    val rounded = origin.length / maxOf(1, (origin.length / length).roundToInt())
    val fitted = rounded.takeIf { rule == TileRule.ROUND } ?: length
    val first = origin.start + placeOf(fitted)
    val count = floor(origin.length / fitted).toInt()
    // A single picture has no space to share, so it sits where it is placed
    val isSpread = rule == TileRule.SPACE && count > 1
    return when {
      rule == TileRule.ONCE || (rule == TileRule.SPACE && !isSpread) -> {
        Row(listOf(first), fitted)
      }

      isSpread -> {
        val step = fitted + (origin.length - fitted * count) / (count - 1)
        Row(starts(origin.start, step, reach, fitted), fitted)
      }

      else -> {
        Row(starts(first, fitted, reach, fitted), fitted)
      }
    }
  }

  private fun starts(
    first: Double,
    step: Double,
    reach: Span,
    length: Double
  ): List<Double> {
    val start = first - step * floor((first - reach.start) / step + 1)
    return generateSequence(start) { it + step }
      .takeWhile { it < reach.end }
      .filter { it + length > reach.start }
      .take(MOST_TILES)
      .toList()
  }

  private fun sizeOf(
    layer: BackgroundLayer,
    origin: Rectangle2D,
    density: Double
  ): NaturalSize {
    // A gradient has no size of its own, so what is `auto` is the box's
    val natural = pictures.naturalSize(layer.image, density)
    val own = natural ?: NaturalSize(origin.width, origin.height)
    val across = origin.width / own.width
    val down = origin.height / own.height

    fun times(by: Double) = NaturalSize(own.width * by, own.height * by)

    return when (val size = layer.size) {
      BackgroundSize.Cover -> {
        times(maxOf(across, down))
      }

      BackgroundSize.Contain -> {
        times(minOf(across, down))
      }

      is BackgroundSize.Sides -> {
        val width = size.width?.of(origin.width, scaled(1.0))
        val height = size.height?.of(origin.height, scaled(1.0))
        // A picture with one side written keeps its shape
        val keptWidth = height?.takeIf { natural != null }?.let { own.width * it / own.height }
        val keptHeight = width?.takeIf { natural != null }?.let { own.height * it / own.width }
        NaturalSize(width ?: keptWidth ?: own.width, height ?: keptHeight ?: own.height)
      }
    }
  }
}
