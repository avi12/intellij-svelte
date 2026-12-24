package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.nodes.CommonAttributes
import com.avi12.intellijsvelte.ui.ops.ChildrenDiff
import com.avi12.intellijsvelte.ui.style.Showing
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.layout.PanelWidget
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.Container
import java.awt.Dimension
import java.awt.Point
import java.awt.image.BufferedImage
import javax.swing.SwingUtilities

@ExtendWith(OnUiThread::class)
class ShowingTest {
  private val attributes = CommonAttributes { node -> node.parent?.let { it.widget.childHintsChanged(it.children) } }

  private fun panel(
    style: String,
    vararg children: UiNode
  ): UiNode {
    val node = UiNode(0, Tag.PANEL, PanelWidget())
    val held = children.toList()
    held.forEach { it.parent = node }
    node.children = held
    node.widget.childrenChanged(ChildrenDiff.diff(emptyList(), held), held)
    restyle(node, style)
    return node
  }

  private fun restyle(
    node: UiNode,
    style: String
  ) {
    node.style = Style.parse(JsonReader(style).readDocument())
    attributes.paint(node)
  }

  private fun UiNode.laidOut(
    width: Int,
    height: Int
  ): UiNode {
    fun settle(container: Container) {
      container.doLayout()
      container.components.filterIsInstance<Container>().forEach(::settle)
    }
    component.size = Dimension(width, height)
    settle(component)
    return this
  }

  private fun UiNode.placeIn(root: UiNode) =
    SwingUtilities.convertPoint(component, Point(), root.component).let {
      listOf(it.x, it.y, component.width, component.height)
    }

  private fun UiNode.colorAt(
    x: Int,
    y: Int
  ): Color {
    val picture = BufferedImage(component.width, component.height, BufferedImage.TYPE_INT_ARGB)
    val pen = picture.createGraphics()
    component.printAll(pen)
    pen.dispose()
    return Color(picture.getRGB(x, y), true)
  }

  private val red = """"width":20,"height":10,"backgroundColor":"#ff0000""""
  private val white = """"backgroundColor":"#ffffff","display":"flex","alignItems":"start""""

  @Test
  fun `a hidden element keeps its room and is not painted`() {
    val hidden = panel("""{$red,"visibility":"hidden"}""")
    val after = panel("""{$red}""")
    val root = panel("{$white}", hidden, after).laidOut(100, 20)
    assertEquals(listOf(20, 0, 20, 10), after.placeIn(root))
    assertEquals(listOf(Color.WHITE, Color.RED), listOf(root.colorAt(5, 5), root.colorAt(25, 5)))
    restyle(hidden, "{$red}")
    assertEquals(Color.RED, root.laidOut(100, 20).colorAt(5, 5))
  }

  @Test
  fun `what is visible in a hidden panel shows without the panel`() {
    val inner = panel("""{"width":10,"height":10,"backgroundColor":"#0000ff","visibility":"visible"}""")
    val hidden =
      panel(
        """{"visibility":"hidden","backgroundColor":"#ff0000","borderWidth":2,"borderStyle":"solid","paddingLeft":8,"width":40}""",
        inner
      )
    val root = panel("{$white}", hidden).laidOut(100, 20)
    assertEquals(listOf(10, 2, 10, 10), inner.placeIn(root))
    assertEquals(listOf(Color.WHITE, Color.BLUE, Color.WHITE), listOf(0, 15, 25).map { root.colorAt(it, 5) })
    restyle(inner, """{"width":10,"height":10,"visibility":"hidden"}""")
    assertEquals(false, hidden.component.isVisible)
  }

  @Test
  fun `a collapsed element gives up its length and keeps the line as thick`() {
    val collapsed = panel("""{"width":30,"height":18,"visibility":"collapse"}""")
    val after = panel("{$red}")
    val root = panel("{$white}", collapsed, after)
    assertEquals(Dimension(20, 18), root.component.preferredSize)
    assertEquals(0, after.placeIn(root.laidOut(100, 20)).first())
  }

  @Test
  fun `the children of a panel without a box are laid out in its place`() {
    val children = List(2) { panel("{$red}") }
    val dissolved =
      panel("""{"display":"contents","backgroundColor":"#00ff00","paddingLeft":9}""", *children.toTypedArray())
    val last = panel("""{$red,"order":-1}""")
    val root = panel("""{"paddingLeft":5,"columnGap":5,$white}""", dissolved, last).laidOut(100, 20)
    assertEquals(listOf(5, 30, 55), (listOf(last) + children).map { it.placeIn(root).first() })
    assertEquals(listOf(Color.WHITE, Color.RED), listOf(root.colorAt(27, 5), root.colorAt(35, 5)))
    assertEquals(
      75,
      root.component
        .apply { size = Dimension() }
        .preferredSize.width
    )
  }

  @Test
  fun `a picture or an input without a box is not there at all`() {
    val picture = UiNode(1, Tag.SVG_IMAGE, PanelWidget())
    restyle(picture, """{"display":"contents"}""")
    assertEquals(false, picture.component.isVisible)
    restyle(picture, """{"display":"block"}""")
    assertEquals(true, picture.component.isVisible)
  }

  @Test
  fun `a contained panel is as large as the style says and not its content`() {
    fun sizeOf(style: String) = panel("{$style}", panel("{$red}")).component.preferredSize
    assertEquals(Dimension(20, 10), sizeOf(""))
    assertEquals(Dimension(0, 0), sizeOf(""""contain":"size""""))
    assertEquals(Dimension(7, 10), sizeOf(""""contain":"inline-size","containIntrinsicWidth":7"""))
    assertEquals(Dimension(7, 9), sizeOf(""""contain":"size","containIntrinsicWidth":7,"containIntrinsicHeight":9"""))
  }

  @Test
  fun `skipped content is not there until it is shown again`() {
    val inner = panel("{$red}")
    val skipping = panel("""{"contentVisibility":"hidden","containIntrinsicHeight":6}""", inner)
    assertEquals(false to Dimension(0, 6), inner.component.isVisible to skipping.component.preferredSize)
    restyle(skipping, "{}")
    assertEquals(true to Dimension(20, 10), inner.component.isVisible to skipping.component.preferredSize)
  }

  @Test
  fun `a panel that cuts its content gives way in a short line`() {
    fun widthOf(style: String): Int {
      val first = panel("{$style}", panel("""{"width":80,"height":10,"flexShrink":0}"""))
      panel("""{"display":"flex"}""", first, panel("""{"width":40,"flexShrink":0}""")).laidOut(60, 20)
      return first.component.width
    }
    assertEquals(20, widthOf(""""overflowX":"hidden""""))
  }

  @Test
  fun `a style leaves alone what a component hides itself`() {
    val page = panel("{$red}")
    val tabs = panel("{}", page)
    page.component.isVisible = false
    restyle(tabs, """{"paddingTop":1}""")
    Showing.updateAround(tabs)
    assertEquals(false, page.component.isVisible)
  }
}
