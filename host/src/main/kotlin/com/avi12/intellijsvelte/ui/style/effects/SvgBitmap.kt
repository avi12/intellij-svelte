package com.avi12.intellijsvelte.ui.style.effects

import com.github.weisj.jsvg.SVGDocument
import com.github.weisj.jsvg.parser.LoaderContext
import com.github.weisj.jsvg.parser.SVGLoader
import com.github.weisj.jsvg.view.ViewBox
import java.awt.RenderingHints
import java.awt.image.BufferedImage
import javax.swing.JComponent
import kotlin.math.ceil

/** How many sizes of an SVG are kept: the pieces of a `border-image` take it at a few at once. */
private const val KEPT_SIZES = 4

/** An SVG, drawn anew at each size it is asked for so that it stays sharp; the last few sizes are kept. */
internal class SvgPicture(
  private val document: SVGDocument
) {
  /** The size it has by itself. */
  val width = ceil(document.size().width).toInt()
  val height = ceil(document.size().height).toInt()

  @Volatile
  private var drawn = emptyList<BufferedImage>()

  fun at(
    columns: Int = width,
    rows: Int = height
  ): BufferedImage {
    val kept = drawn.firstOrNull { it.width == columns && it.height == rows }
    return kept ?: draw(columns, rows).also { drawn = (listOf(it) + drawn).take(KEPT_SIZES) }
  }

  private fun draw(
    columns: Int,
    rows: Int
  ): BufferedImage {
    val image = BufferedImage(columns, rows, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    val size = document.size()
    graphics.scale(columns / size.width.toDouble(), rows / size.height.toDouble())
    val unattached: JComponent? = null
    document.render(unattached, graphics, ViewBox(0f, 0f, size.width, size.height))
    graphics.dispose()
    return image
  }

  companion object {
    /** Null when the bytes are no SVG, or one of no size. */
    fun of(bytes: ByteArray): SvgPicture? {
      val document = SVGLoader().load(bytes.inputStream(), null, LoaderContext.createDefault()) ?: return null
      return SvgPicture(document).takeIf { it.width > 0 && it.height > 0 }
    }
  }
}

/** An SVG drawn once into a picture of the size it has by itself. */
internal object SvgBitmap {
  fun draw(bytes: ByteArray): BufferedImage? = SvgPicture.of(bytes)?.at()
}
