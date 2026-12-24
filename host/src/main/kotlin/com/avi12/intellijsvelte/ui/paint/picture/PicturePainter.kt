package com.avi12.intellijsvelte.ui.paint.picture

import com.avi12.intellijsvelte.ui.paint.box.densityOf
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.filter
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.style.box.BlendMode
import com.avi12.intellijsvelte.ui.style.box.PictureLook
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage
import kotlin.math.hypot
import kotlin.math.roundToInt

/** A picture is never drawn with more pixels than this in one direction: what is larger is enlarged from it. */
internal const val MOST_PIXELS = 4096

/** The size of a picture by itself, in the pixels of a component. */
internal data class NaturalSize(
  val width: Double,
  val height: Double
)

/** Draws any picture a stylesheet can name into a rectangle. */
internal class PicturePainter(
  private val look: PictureLook,
  /** The color of the element's text, which `currentcolor` in a gradient is. */
  private val current: Int
) {
  /** Null for a gradient or a color, which fill whatever they are given. */
  fun naturalSize(
    image: BackgroundImage,
    density: Double
  ): NaturalSize? =
    when (image) {
      is BackgroundImage.Picture -> {
        val vector = image.vector?.let { it.width to it.height }
        val size = vector ?: image.bitmap(look.isOriented)?.let { it.width to it.height }
        size?.let { (width, height) -> NaturalSize(scaled(width.toDouble()), scaled(height.toDouble())) }
      }

      is BackgroundImage.Choice -> {
        image.pick(density)?.let { option ->
          naturalSize(option.image, density)?.let { NaturalSize(it.width / option.density, it.height / option.density) }
        }
      }

      is BackgroundImage.Mixed -> {
        image.parts.firstNotNullOfOrNull { (part, _) -> naturalSize(part, density) }
      }

      is BackgroundImage.Changed -> {
        naturalSize(image.image, density)
      }

      is BackgroundImage.Linear, is BackgroundImage.Radial, is BackgroundImage.Conic, is BackgroundImage.Plain -> {
        null
      }
    }

  /** Fills [area] with the picture. */
  fun draw(
    g: Graphics2D,
    image: BackgroundImage,
    area: Rectangle2D
  ) {
    when (image) {
      is BackgroundImage.Linear -> {
        g.paint = GradientPaints.linear(image, area, current)
        g.fill(area)
      }

      is BackgroundImage.Radial -> {
        g.paint = GradientPaints.radial(image, area, current)
        g.fill(area)
      }

      is BackgroundImage.Plain -> {
        g.color = Color(image.color, true)
        g.fill(area)
      }

      is BackgroundImage.Conic -> {
        bitmap(g, ConicPicture.draw(image, area.width, area.height, densityOf(g), current), area, isExact = true)
      }

      is BackgroundImage.Picture -> {
        picture(g, image, area)
      }

      is BackgroundImage.Choice -> {
        image.pick(densityOf(g))?.let { draw(g, it.image, area) }
      }

      is BackgroundImage.Mixed -> {
        apart(g, area) { layer -> image.parts.forEach { (part, share) -> added(layer, part, share, area) } }
      }

      is BackgroundImage.Changed -> {
        val layer = layerOn(g, area)
        layer.fill { draw(it, image.image, area) }
        layer.filter(image.filters)
        layer.draw(g)
      }
    }
  }

  // An SVG is drawn at the pixels it takes on the screen, any other picture is enlarged or shrunk to them
  private fun picture(
    g: Graphics2D,
    image: BackgroundImage.Picture,
    area: Rectangle2D
  ) {
    val place = g.transform
    val columns = (area.width * hypot(place.scaleX, place.shearY)).roundToInt().coerceIn(1, MOST_PIXELS)
    val rows = (area.height * hypot(place.shearX, place.scaleY)).roundToInt().coerceIn(1, MOST_PIXELS)
    val drawn = image.vector?.at(columns, rows)
    val pixels = drawn ?: image.bitmap(look.isOriented) ?: return
    bitmap(g, pixels, area, isExact = drawn != null)
  }

  // Each picture of a cross-fade adds its share of light and of opacity
  private fun added(
    layer: AlphaLayer,
    part: BackgroundImage,
    share: Double,
    area: Rectangle2D
  ) {
    val own = AlphaLayer(layer.area, layer.density)
    own.fill { draw(it, part, area) }
    layer.blend(own, BlendMode.PLUS_LIGHTER, share)
  }

  private fun apart(
    g: Graphics2D,
    area: Rectangle2D,
    draw: (AlphaLayer) -> Unit
  ) {
    val layer = layerOn(g, area)
    draw(layer)
    layer.draw(g)
  }

  private fun bitmap(
    g: Graphics2D,
    picture: BufferedImage,
    area: Rectangle2D,
    isExact: Boolean
  ) {
    val pen = g.create() as Graphics2D
    try {
      val isPixelated = isExact || look.isPixelated
      val nearest = RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR.takeIf { isPixelated }
      pen.setRenderingHint(
        RenderingHints.KEY_INTERPOLATION,
        nearest ?: RenderingHints.VALUE_INTERPOLATION_BILINEAR
      )
      pen.translate(area.x, area.y)
      pen.scale(area.width / picture.width, area.height / picture.height)
      pen.drawImage(picture, 0, 0, null)
    } finally {
      pen.dispose()
    }
  }

  companion object {
    /** Puts [picture] over what is there, showing [share] of it. */
    fun faded(share: Double): AlphaComposite =
      AlphaComposite.getInstance(AlphaComposite.SRC_OVER, share.coerceIn(0.0, 1.0).toFloat())
  }
}
