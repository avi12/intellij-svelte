package com.avi12.intellijsvelte.language.images

import com.avi12.intellijsvelte.decorations.HexColors
import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import java.awt.Component
import java.awt.Font
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.font.FontRenderContext
import java.awt.font.TextAttribute
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/**
 * A text or a glyph of an icon font drawn as a picture. The font and its measurements are made once per source
 * (the drawing is kept by [ImageIcons]), so a list of thousands of rows costs one font lookup per distinct font and
 * a `drawString` per row, never an SVG parse or a bitmap. A font the machine lacks falls back to the default.
 * The color follows the editor's text color when the source names none, so it stays right when the theme changes.
 */
internal class TextDrawing(
  private val source: ImageSource.Text
) : Drawing {
  private val font: Font = styled(source.typeset)
  private val explicitColor = source.typeset.color?.let(HexColors::parse)
  private val bounds = font.getStringBounds(source.text, MEASURING)
  private val isGlyph = source.text.codePointCount(0, source.text.length) == 1

  // A glyph is a square box, so a row's icons line up; a label is as wide as its text
  override val width =
    when {
      isGlyph -> font.size2D
      else -> bounds.width.toFloat()
    }
  override val height = font.size2D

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
    graphics.scale((width / this.width).toDouble(), (height / this.height).toDouble())
    graphics.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON)
    graphics.font = font
    graphics.color = explicitColor ?: IdeAppearance.scheme.defaultForeground
    val metrics = graphics.fontMetrics
    val left = (this.width - bounds.width.toFloat()) / 2
    val baseline = (this.height - metrics.height) / 2f + metrics.ascent
    graphics.drawString(source.text, left, baseline)
  }

  private companion object {
    const val DEFAULT_SIZE = 16f
    const val WEIGHT_STEP = 100

    // A font file is read once, however many rows use it; one that cannot be read is tried again and falls back to the family
    val FILES = ConcurrentHashMap<String, Font>()

    fun baseFont(typeset: ImageSource.Typeset): Font {
      val fromFile =
        typeset.fontFile?.let { path ->
          runCatching { FILES.computeIfAbsent(path) { load(it) } }.getOrNull()
        }
      return fromFile ?: Font(typeset.fontFamily, Font.PLAIN, 1)
    }

    // CSS weights 100..900 on java.awt's TextAttribute.WEIGHT scale (0.5 extra light .. 2.75 ultra bold)
    val WEIGHTS = floatArrayOf(0.5f, 0.75f, 0.875f, 1f, 1.25f, 1.75f, 2f, 2.5f, 2.75f)

    fun styled(typeset: ImageSource.Typeset): Font {
      val attributes = HashMap<TextAttribute, Any>()
      attributes[TextAttribute.SIZE] = typeset.size ?: DEFAULT_SIZE
      typeset.fontWeight?.let { weight ->
        attributes[TextAttribute.WEIGHT] = WEIGHTS[(weight / WEIGHT_STEP - 1).coerceIn(WEIGHTS.indices)]
      }
      val isSlanted = typeset.fontStyle != ImageSource.FontSlant.NORMAL
      if (isSlanted) {
        attributes[TextAttribute.POSTURE] = TextAttribute.POSTURE_OBLIQUE
      }
      when (typeset.decoration) {
        ImageSource.TextLine.UNDERLINE -> {
          attributes[TextAttribute.UNDERLINE] = TextAttribute.UNDERLINE_ON
        }

        ImageSource.TextLine.LINE_THROUGH -> {
          attributes[TextAttribute.STRIKETHROUGH] = TextAttribute.STRIKETHROUGH_ON
        }

        ImageSource.TextLine.NONE -> {}
      }
      return baseFont(typeset).deriveFont(attributes)
    }

    fun load(path: String): Font = Font.createFont(Font.TRUETYPE_FONT, File(path))

    val MEASURING = FontRenderContext(null, true, true)
  }
}
