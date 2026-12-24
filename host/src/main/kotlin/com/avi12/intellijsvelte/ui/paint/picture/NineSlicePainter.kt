package com.avi12.intellijsvelte.ui.paint.picture

import com.avi12.intellijsvelte.ui.paint.box.densityOf
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.box.EdgeRepeat
import com.avi12.intellijsvelte.ui.style.box.EdgeWidth
import com.avi12.intellijsvelte.ui.style.box.NineSlice
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import java.awt.Graphics2D
import java.awt.geom.Rectangle2D
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/** A stretch of one direction: where it starts and how long it is. */
private data class Stretch(
  val start: Double,
  val length: Double
)

/** The cuts of a picture or of a box in one direction: the near edge, the middle and the far edge. */
private class Thirds(
  start: Double,
  whole: Double,
  near: Double,
  far: Double
) {
  val near = Stretch(start, near)
  val middle = Stretch(start + near, maxOf(0.0, whole - near - far))
  val far = Stretch(start + whole - far, far)
}

/** Draws a picture cut in nine around a box: `border-image` and `mask-border`. */
internal class NineSlicePainter(
  private val pictures: PicturePainter
) {
  /** [box] is the border box, [borders] how wide its borders are. */
  fun paint(
    g: Graphics2D,
    slice: NineSlice,
    box: Rectangle2D,
    borders: BySide<Double>
  ) {
    val outset = lengths(slice.outset, borders, box) { 0.0 }
    val area =
      Rectangle2D.Double(
        box.x - outset.left,
        box.y - outset.top,
        box.width + outset.left + outset.right,
        box.height + outset.top + outset.bottom
      )
    val natural = pictures.naturalSize(slice.image, densityOf(g)) ?: NaturalSize(area.width, area.height)
    val picture = StretchedPicture(pictures, slice.image, natural, densityOf(g))
    val cuts =
      BySide(
        slice.slice.top
          .of(natural.height, scaled(1.0))
          .coerceIn(0.0, natural.height),
        slice.slice.right
          .of(natural.width, scaled(1.0))
          .coerceIn(0.0, natural.width),
        slice.slice.bottom
          .of(natural.height, scaled(1.0))
          .coerceIn(0.0, natural.height),
        slice.slice.left
          .of(natural.width, scaled(1.0))
          .coerceIn(0.0, natural.width)
      )
    Pieces(g, picture, slice, cuts, area, fitted(lengths(slice.width, borders, area) { it(cuts) }, area)).paint()
  }

  // Edges that would cross are all made narrower by as much
  private fun fitted(
    widths: BySide<Double>,
    area: Rectangle2D
  ): BySide<Double> {
    val across = area.width / maxOf(area.width, widths.left + widths.right)
    val down = area.height / maxOf(area.height, widths.top + widths.bottom)
    val share = minOf(across, down)
    return widths.map { it * share }
  }

  companion object {
    /** How far beyond the box the picture reaches. */
    fun reach(
      slice: NineSlice,
      box: Rectangle2D,
      borders: BySide<Double>
    ): Int {
      val outset = lengths(slice.outset, borders, box) { 0.0 }
      return ceil(maxOf(outset.top, outset.right, outset.bottom, outset.left)).toInt()
    }

    // A number is so many times the border, `auto` the size of the slice
    private fun lengths(
      written: BySide<out EdgeWidth?>,
      borders: BySide<Double>,
      area: Rectangle2D,
      natural: ((BySide<Double>) -> Double) -> Double
    ): BySide<Double> {
      fun side(
        width: EdgeWidth?,
        whole: Double,
        of: (BySide<Double>) -> Double
      ): Double =
        when (width) {
          is EdgeWidth.Times -> width.factor * of(borders)
          is EdgeWidth.Length -> width.length.of(whole, scaled(1.0))
          null -> natural(of)
        }

      return BySide(
        side(written.top, area.height) { it.top },
        side(written.right, area.width) { it.right },
        side(written.bottom, area.height) { it.bottom },
        side(written.left, area.width) { it.left }
      )
    }
  }
}

/** One direction of a piece: where it is in the picture and around the box, and how it fills its place. */
private class Way(
  val from: Stretch,
  val to: Stretch,
  private val rule: EdgeRepeat,
  /** How much larger one tile is than it is in the picture. */
  private val scale: Double = 1.0
) {
  val isEmpty: Boolean
    get() = from.length <= 0 || to.length <= 0

  val share: Double
    get() = (to.length / from.length).takeIf { from.length > 0 } ?: 1.0

  fun tiles(): List<Stretch> {
    val tile = from.length * scale
    return when (rule) {
      EdgeRepeat.STRETCH -> {
        listOf(to)
      }

      EdgeRepeat.REPEAT -> {
        // One tile stands in the middle of the side
        val middle = to.start + (to.length - tile) / 2
        val first = middle - tile * floor((middle - to.start) / tile + 1)
        generateSequence(first) { it + tile }
          .takeWhile { it < to.start + to.length }
          .map { Stretch(it, tile) }
          .toList()
      }

      EdgeRepeat.ROUND -> {
        val count = maxOf(1, (to.length / tile).roundToInt())
        List(count) { Stretch(to.start + to.length * it / count, to.length / count) }
      }

      EdgeRepeat.SPACE -> {
        val count = floor(to.length / tile).toInt()
        val gap = (to.length - tile * count) / (count + 1)
        List(count) { Stretch(to.start + gap + (tile + gap) * it, tile) }
      }
    }
  }
}

/** The whole picture at each size the pieces take it, so that an SVG and a gradient are not enlarged pixels. */
private class StretchedPicture(
  private val pictures: PicturePainter,
  private val image: BackgroundImage,
  val natural: NaturalSize,
  private val density: Double
) {
  private val sizes = mutableMapOf<Pair<Double, Double>, AlphaLayer>()

  /** Draws the picture [across] and [down] times as large, the point ([left], [top]) of it at the origin. */
  fun draw(
    g: Graphics2D,
    across: Double,
    down: Double,
    left: Double,
    top: Double
  ) {
    val drawnAcross = minOf(across, MOST_PIXELS / (natural.width * density))
    val drawnDown = minOf(down, MOST_PIXELS / (natural.height * density))
    val layer = sizes.getOrPut(drawnAcross to drawnDown) { stretched(drawnAcross, drawnDown) }
    g.scale(across / drawnAcross, down / drawnDown)
    layer.draw(g, -left * drawnAcross, -top * drawnDown)
  }

  private fun stretched(
    across: Double,
    down: Double
  ): AlphaLayer {
    val layer = AlphaLayer(Rectangle2D.Double(0.0, 0.0, natural.width * across, natural.height * down), density)
    layer.fill {
      it.scale(across, down)
      pictures.draw(it, image, Rectangle2D.Double(0.0, 0.0, natural.width, natural.height))
    }
    return layer
  }
}

private class Pieces(
  private val g: Graphics2D,
  private val picture: StretchedPicture,
  private val slice: NineSlice,
  private val cuts: BySide<Double>,
  area: Rectangle2D,
  private val widths: BySide<Double>
) {
  private val fromX = Thirds(0.0, picture.natural.width, cuts.left, cuts.right)
  private val fromY = Thirds(0.0, picture.natural.height, cuts.top, cuts.bottom)
  private val toX = Thirds(area.x, area.width, widths.left, widths.right)
  private val toY = Thirds(area.y, area.height, widths.top, widths.bottom)

  fun paint() {
    val still = EdgeRepeat.STRETCH
    val rows = listOf(Way(fromY.near, toY.near, still), Way(fromY.far, toY.far, still))
    val columns = listOf(Way(fromX.near, toX.near, still), Way(fromX.far, toX.far, still))
    for (row in rows) {
      columns.forEach { column -> piece(column, row) }
      piece(Way(fromX.middle, toX.middle, slice.across, row.share), row)
    }
    columns.forEach { column -> piece(column, Way(fromY.middle, toY.middle, slice.down, column.share)) }
    if (slice.isFilled) {
      val across = scaleOf(widths.top to cuts.top, widths.bottom to cuts.bottom)
      val down = scaleOf(widths.left to cuts.left, widths.right to cuts.right)
      piece(Way(fromX.middle, toX.middle, slice.across, across), Way(fromY.middle, toY.middle, slice.down, down))
    }
  }

  private fun scaleOf(vararg edges: Pair<Double, Double>) =
    edges.firstOrNull { (to, from) -> to > 0 && from > 0 }?.let { (to, from) -> to / from } ?: 1.0

  private fun piece(
    across: Way,
    down: Way
  ) {
    val isEmpty = across.isEmpty || down.isEmpty
    if (isEmpty) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.clip(Rectangle2D.Double(across.to.start, down.to.start, across.to.length, down.to.length))
      for (left in across.tiles()) {
        for (top in down.tiles()) {
          draw(pen, across.from, down.from, left, top)
        }
      }
    } finally {
      pen.dispose()
    }
  }

  private fun draw(
    pen: Graphics2D,
    fromX: Stretch,
    fromY: Stretch,
    toX: Stretch,
    toY: Stretch
  ) {
    val part = pen.create() as Graphics2D
    try {
      part.clip(Rectangle2D.Double(toX.start, toY.start, toX.length, toY.length))
      part.translate(toX.start, toY.start)
      picture.draw(part, toX.length / fromX.length, toY.length / fromY.length, fromX.start, fromY.start)
    } finally {
      part.dispose()
    }
  }
}
