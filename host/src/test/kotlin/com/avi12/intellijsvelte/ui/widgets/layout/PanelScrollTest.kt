package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.ops.ChildrenDiff
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.layout.scroll.PanelScrollPane
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Container
import java.awt.Dimension
import javax.swing.JScrollBar

@ExtendWith(OnUiThread::class)
class PanelScrollTest {
  private fun panel(
    style: String,
    vararg children: UiNode
  ): UiNode {
    val node = UiNode(0, Tag.PANEL, PanelWidget())
    node.children = children.toList()
    node.widget.childrenChanged(ChildrenDiff.diff(emptyList(), node.children), node.children)
    return node.styled(style)
  }

  private fun UiNode.styled(json: String): UiNode {
    style = Style.parse(JsonReader(json).readDocument())
    widget.styleChanged(style)
    widget.childHintsChanged(children)
    return this
  }

  private fun box(
    width: Int,
    height: Int
  ) = panel("""{"width":$width,"height":$height,"flexShrink":0}""")

  private fun UiNode.laidOut(
    width: Int,
    height: Int
  ): UiNode {
    fun settle(container: Container) {
      container.doLayout()
      container.components.filterIsInstance<Container>().forEach(::settle)
    }
    component.size = Dimension(width, height)
    repeat(3) { settle(component) }
    return this
  }

  private fun UiNode.pane() = component.components.filterIsInstance<PanelScrollPane>().single()

  private fun JScrollBar.range() = maximum - visibleAmount

  @Test
  fun `content taller than the panel scrolls with the padding around it`() {
    val tall = box(20, 300)
    val style = """{"overflowX":"auto","overflowY":"auto","paddingTop":10,"paddingLeft":5,"paddingBottom":7}"""
    val scrolling = panel(style, tall).laidOut(100, 80)
    assertEquals(100 to 80, scrolling.pane().let { it.width to it.height })
    assertEquals(317 - 80, scrolling.pane().verticalScrollBar.range())
    assertEquals(listOf(5, 10, 300), tall.component.let { listOf(it.x, it.y, it.height) })
    assertEquals(317, panel(style, box(20, 300)).component.preferredSize.height)
  }

  @Test
  fun `a line that cannot shrink scrolls across only when the panel lets it`() {
    fun scrolling(across: String) =
      panel(
        """{"display":"flex","overflowX":"$across","overflowY":"auto"}""",
        box(90, 10),
        box(90, 10)
      ).laidOut(100, 50)
    assertEquals(80, scrolling("auto").pane().horizontalScrollBar.range())
    assertEquals(false, scrolling("hidden").pane().horizontalScrollBar.isVisible)
  }

  @Test
  fun `content that fits fills the panel`() {
    val growing = panel("""{"flexGrow":1}""")
    val scrolling = panel("""{"overflowY":"auto"}""", growing).laidOut(100, 80)
    assertEquals(Dimension(100, 80), growing.component.size)
    assertEquals(0, scrolling.pane().verticalScrollBar.range())
  }

  @Test
  fun `the children stay the same ones when the panel starts and stops scrolling`() {
    val children = listOf(box(20, 30), box(20, 40))
    val node = panel("{}", *children.toTypedArray())
    val component = node.component
    node.styled("""{"overflowY":"scroll"}""").laidOut(100, 50)
    assertEquals(listOf(0, 30), children.map { it.component.y })
    assertSame(component, node.component)
    node.styled("""{"overflowY":"visible"}""").laidOut(100, 100)
    assertEquals(children.map { it.component }, component.components.toList())
    assertEquals(listOf(0, 30), children.map { it.component.y })
  }

  @Test
  fun `a scrolling panel gives way in a panel short of room`() {
    val list = panel("""{"overflowY":"auto"}""", box(20, 500))
    panel("""{"display":"flex","flexDirection":"column"}""", box(20, 30), list).laidOut(100, 100)
    assertEquals(70, list.component.height)
  }
}
