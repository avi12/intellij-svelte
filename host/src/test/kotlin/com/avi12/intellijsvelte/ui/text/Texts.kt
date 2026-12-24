package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier
import com.avi12.intellijsvelte.ui.style.effects.TextBox
import com.avi12.intellijsvelte.ui.widgets.LabelWidget
import java.awt.Color
import java.awt.Font
import java.awt.image.BufferedImage
import javax.swing.JLabel

private const val INK = 200

/** A label with a style, as the app makes one. */
internal class StyledLabel(
  text: String,
  style: String
) {
  private val node = UiNode(1, Tag.LABEL, LabelWidget())
  val label = node.component as JLabel

  init {
    label.font = Font(Font.SANS_SERIF, Font.PLAIN, 12)
    label.foreground = Color.BLACK
    label.text = text
    restyle(style)
  }

  fun restyle(style: String) {
    node.style = Style.parse(JsonReader(style).readDocument())
    StyleApplier.apply(node)
    TextBox.apply(node)
  }

  fun heightAt(width: Int): Int =
    checkNotNull(TextMeasures.heightAt(label, width)) { "the host does not draw the text" }

  /** What it paints at a size, on white. */
  fun painted(
    width: Int = label.preferredSize.width,
    height: Int = label.preferredSize.height
  ): BufferedImage {
    label.setSize(width, height)
    val image = BufferedImage(width, height, BufferedImage.TYPE_INT_RGB)
    val pen = image.createGraphics()
    pen.color = Color.WHITE
    pen.fillRect(0, 0, width, height)
    label.paint(pen)
    pen.dispose()
    return image
  }
}

/** The columns of a picture with a pixel [isInk] says yes to. */
internal fun BufferedImage.columnsOf(isInk: (Color) -> Boolean): List<Int> =
  (0 until width).filter { x -> (0 until height).any { y -> isInk(Color(getRGB(x, y))) } }

internal fun BufferedImage.rowsOf(isInk: (Color) -> Boolean): List<Int> =
  (0 until height).filter { y -> (0 until width).any { x -> isInk(Color(getRGB(x, y))) } }

internal fun isDark(color: Color): Boolean = color.red < INK && color.green < INK && color.blue < INK

internal fun isRed(color: Color): Boolean = color.red > INK && color.green < INK / 2 && color.blue < INK / 2
