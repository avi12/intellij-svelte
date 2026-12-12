package com.avi12.intellijsvelte.ui.style.effects

import com.github.weisj.jsvg.parser.LoaderContext
import com.github.weisj.jsvg.parser.SVGLoader
import com.github.weisj.jsvg.view.ViewBox
import java.awt.RenderingHints
import java.awt.image.BufferedImage
import javax.swing.JComponent
import kotlin.math.ceil

/** An SVG drawn once into a picture of the size it has by itself. */
internal object SvgBitmap {
  fun draw(bytes: ByteArray): BufferedImage? {
    val document = SVGLoader().load(bytes.inputStream(), null, LoaderContext.createDefault()) ?: return null
    val size = document.size()
    val width = ceil(size.width).toInt()
    val height = ceil(size.height).toInt()
    val isEmpty = width <= 0 || height <= 0
    if (isEmpty) {
      return null
    }
    val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    val unattached: JComponent? = null
    document.render(unattached, graphics, ViewBox(0f, 0f, size.width, size.height))
    graphics.dispose()
    return image
  }
}
