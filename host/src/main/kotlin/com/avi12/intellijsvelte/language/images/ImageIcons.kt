package com.avi12.intellijsvelte.language.images

import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.avi12.intellijsvelte.media.MediaKind
import com.avi12.intellijsvelte.media.RasterImages
import com.github.weisj.jsvg.SVGDocument
import com.github.weisj.jsvg.parser.LoaderContext
import com.github.weisj.jsvg.parser.SVGLoader
import com.github.weisj.jsvg.view.ViewBox
import com.intellij.ui.scale.JBUIScale
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.image.BufferedImage
import java.util.Base64
import java.util.Collections
import javax.swing.Icon

/**
 * Draws the app's pictures at a logical size. An SVG is drawn as vectors straight onto the target by JSVG, the
 * library the platform itself renders SVG with, so it is sharp at any display scale with nothing to rasterise or
 * cache per scale; a PNG is scaled to the size with smooth interpolation. A picture that cannot be read draws nothing.
 */
internal object ImageIcons {
  private const val REMEMBERED = 256

  // A list of icon-font rows holds one small drawing per row, far more than documents or pictures
  private const val REMEMBERED_TEXTS = 4096
  private val decoded = Collections.synchronizedMap(RecentMap<ImageSource, Drawing>(REMEMBERED))
  private val texts = Collections.synchronizedMap(RecentMap<ImageSource, Drawing>(REMEMBERED_TEXTS))

  /** Drops every drawing kept: the next draw decodes again, so none outlives the scheme it was made under. */
  fun forget() {
    decoded.clear()
    texts.clear()
  }

  fun icon(
    source: ImageSource,
    width: Float,
    height: Float
  ): Icon = SizedIcon(drawingOf(source), width, height)

  /** The picture at the size it has by itself, or null for one that cannot be read. */
  fun natural(source: ImageSource): Icon? {
    val drawing = drawingOf(source)
    val hasSize = drawing.width > 0 && drawing.height > 0
    return SizedIcon(drawing, drawing.width, drawing.height).takeIf { hasSize }
  }

  private fun drawingOf(source: ImageSource): Drawing = cacheOf(source).getOrPut(source) { decode(source) }

  private fun cacheOf(source: ImageSource) =
    when (source) {
      is ImageSource.Text -> texts
      else -> decoded
    }

  private fun decode(source: ImageSource): Drawing =
    runCatching {
      when (source) {
        is ImageSource.Svg -> vector(source.source)
        is ImageSource.Png -> bitmap(source.base64)
        is ImageSource.Text -> TextDrawing(source)
      }
    }.getOrNull() ?: NoDrawing

  private fun vector(svg: String): Drawing? {
    val typeset = svgWithIdeFont(svg, uiFontFamily())
    return parsedSvg(typeset)?.let { VectorDrawing(typeset, it) }
  }

  // A picture is what its bytes are: a `{ png }` that holds an SVG is drawn as one
  private fun bitmap(base64: String): Drawing? {
    val bytes = Base64.getDecoder().decode(base64)
    val isSvg = RasterImages.kindOf(bytes) == MediaKind.SVG
    if (isSvg) {
      return vector(String(bytes, Charsets.UTF_8))
    }
    return RasterImages.read(bytes)?.let(::BitmapDrawing)
  }
}

private class RecentMap<Key, Value>(
  private val capacity: Int
) : LinkedHashMap<Key, Value>() {
  override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Key, Value>): Boolean = size > capacity
}

/** Something that fills a rectangle whose corner is the graphics' origin, and the size it has by itself. */
internal interface Drawing {
  val width: Float
  val height: Float

  fun draw(
    component: Component?,
    graphics: Graphics2D,
    width: Float,
    height: Float
  )
}

internal object NoDrawing : Drawing {
  override val width = 0f
  override val height = 0f

  override fun draw(
    component: Component?,
    graphics: Graphics2D,
    width: Float,
    height: Float
  ) = Unit
}

internal fun parsedSvg(svg: String): SVGDocument? =
  runCatching { SVGLoader().load(svg.byteInputStream(), null, LoaderContext.createDefault()) }.getOrNull()

/**
 * An SVG whose `currentColor` is the editor's text colour at the time it is drawn, as in the documentation popup: the
 * document is parsed again when that colour changes (a scheme or theme switch), so a cached icon never keeps the old one.
 */
internal class VectorDrawing(
  private val source: String,
  private val natural: SVGDocument,
  private val foreground: () -> Color = { IdeAppearance.scheme.defaultForeground }
) : Drawing {
  override val width = natural.size().width
  override val height = natural.size().height

  @Volatile
  private var colored: Pair<Color, SVGDocument?>? = null

  private val hasCurrentColor = source.contains("currentColor", ignoreCase = true)

  private fun documentFor(color: Color): SVGDocument? {
    colored?.takeIf { it.first == color }?.let { return it.second }
    val document = parsedSvg(svgWithCurrentColor(source, color))
    colored = color to document
    return document
  }

  override fun draw(
    component: Component?,
    graphics: Graphics2D,
    width: Float,
    height: Float
  ) {
    val hasSize = this.width > 0 && this.height > 0
    if (!hasSize) {
      return
    }
    val document =
      if (hasCurrentColor) {
        documentFor(foreground()) ?: return
      } else {
        natural
      }
    graphics.scale((width / this.width).toDouble(), (height / this.height).toDouble())
    document.render(component, graphics, ViewBox(0f, 0f, this.width, this.height))
  }
}

private class BitmapDrawing(
  private val image: BufferedImage
) : Drawing {
  override val width = image.width.toFloat()
  override val height = image.height.toFloat()

  override fun draw(
    component: Component?,
    graphics: Graphics2D,
    width: Float,
    height: Float
  ) {
    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC)
    graphics.scale((width / image.width).toDouble(), (height / image.height).toDouble())
    graphics.drawImage(image, 0, 0, null)
  }
}

/** An icon of a logical size, which follows the IDE's zoom. */
private class SizedIcon(
  private val drawing: Drawing,
  private val width: Float,
  private val height: Float
) : Icon {
  override fun getIconWidth(): Int = Math.round(JBUIScale.scale(width))

  override fun getIconHeight(): Int = Math.round(JBUIScale.scale(height))

  override fun paintIcon(
    component: Component?,
    graphics: Graphics,
    x: Int,
    y: Int
  ) {
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      canvas.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      canvas.translate(x, y)
      drawing.draw(component, canvas, JBUIScale.scale(width), JBUIScale.scale(height))
    } finally {
      canvas.dispose()
    }
  }
}
