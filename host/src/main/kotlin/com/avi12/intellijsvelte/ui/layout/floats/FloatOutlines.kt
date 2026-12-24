package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.StyleSizes
import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.columns.FloatShape
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import java.awt.Container
import java.awt.Dimension
import java.awt.Insets
import java.awt.Rectangle
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage

private const val OPAQUE = 255
private const val ALPHA_SHIFT = 24

/** The outline the style of a float gives it in a panel [room] pixels wide. */
internal class FloatOutlines(
  private val item: LayoutItem,
  private val shape: FloatShape,
  private val room: Int,
  private val measures: Measures
) {
  private val pictures = PicturePainter(item.style.effects.box.pictures, item.component.foreground?.rgb ?: 0)

  /** The outline of the float in a box of this size, its margins included. */
  fun of(size: Dimension): FloatOutline {
    val frame = frameIn(size)
    val drawn = shape.outline?.let { FloatOutline.of(frame.outlineOf(it), Rectangle(size)) }
    val outline = drawn ?: covered(shape.picture, frame.area(BoxArea.CONTENT), size.height)
    val margin = shape.margin?.on(LengthBasis(room.toDouble(), scaled(1.0))) ?: 0.0
    return outline.grown(margin.coerceAtLeast(0.0), size.width)
  }

  private fun frameIn(size: Dimension): BoxFrame {
    val sizes = StyleSizes(item, Room(room), measures)
    val across = sizes.horizontal
    val down = sizes.vertical
    val border =
      Rectangle2D.Double(
        across.before.toDouble(),
        down.before.toDouble(),
        (size.width - across.total).coerceAtLeast(0).toDouble(),
        (size.height - down.total).coerceAtLeast(0).toDouble()
      )
    val margin = BySide(down.before, across.after, down.after, across.before).map { it.toDouble() }
    val insets = (item.component as? Container)?.insets ?: Insets(0, 0, 0, 0)
    return BoxFrame(border, item.style.effects.box, insets, margin)
  }

  // Each row from its first to its last pixel where the picture is opaque enough
  private fun covered(
    picture: BackgroundImage?,
    content: Rectangle2D,
    height: Int
  ): FloatOutline {
    val isDrawable = picture != null && content.width >= 1 && content.height >= 1
    if (!isDrawable) {
      return FloatOutline(emptyList())
    }
    val image = BufferedImage(content.width.toInt(), content.height.toInt(), BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    try {
      pictures.draw(pen, picture, Rectangle(image.width, image.height))
    } finally {
      pen.dispose()
    }
    val above = List<RowReach?>(content.y.toInt()) { null }
    val rows = (0 until image.height).map { reachOf(image, it, content.x) }
    return FloatOutline((above + rows).take(height))
  }

  private fun reachOf(
    image: BufferedImage,
    row: Int,
    left: Double
  ): RowReach? {
    fun isCovered(column: Int) = (image.getRGB(column, row) ushr ALPHA_SHIFT) > shape.threshold * OPAQUE
    val columns = 0 until image.width
    val first = columns.firstOrNull(::isCovered) ?: return null
    return RowReach(left + first, left + columns.last(::isCovered) + 1)
  }
}
