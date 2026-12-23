package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.StyleApplier
import java.awt.Component
import java.awt.Dimension
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.JPanel

/** The style the engine sends as this text. */
internal fun styleOf(json: String): Style = Style.parse(JsonReader("{$json}").readDocument())

/** A child that wants to be [width] by [height], and can shrink to [least]. */
internal fun box(
  width: Int,
  height: Int,
  least: Dimension = Dimension(width, height)
): JComponent =
  object : JPanel() {
    override fun getPreferredSize() = Dimension(width, height)

    override fun getMinimumSize() = least
  }

/** A panel laid out as a plugin's is: the style of the panel and of each child, as the engine writes them. */
internal class LaidOut(
  panelStyle: String,
  private val children: List<Pair<Component, String>>
) {
  val layout = FlexLayout()
  val panel = JPanel(layout)

  init {
    val styles = children.map { (_, json) -> styleOf(json) }
    layout.panel = styleOf(panelStyle)
    children.forEachIndexed { index, (child) ->
      panel.add(child)
      layout.setStyle(child, styles[index])
      (child as? JComponent)?.takeIf { styles[index].hasSize }?.let { StyleApplier.applySizes(it, styles[index]) }
    }
  }

  /** Where each child is once the panel is [width] by [height]. */
  fun at(
    width: Int,
    height: Int
  ): List<Rectangle> {
    panel.setSize(width, height)
    panel.doLayout()
    return children.map { it.first.bounds }
  }
}

internal fun laidOut(
  panelStyle: String,
  vararg children: Pair<Component, String>
) = LaidOut(panelStyle, children.toList())

/** [count] children of one size with no style of their own. */
internal fun boxes(
  count: Int,
  width: Int = 20,
  height: Int = 10
): Array<Pair<Component, String>> = Array(count) { box(width, height) to "" }
