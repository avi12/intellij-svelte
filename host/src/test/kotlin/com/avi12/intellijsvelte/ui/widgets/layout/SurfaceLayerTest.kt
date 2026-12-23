package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.position.anchorNames
import com.avi12.intellijsvelte.ui.layout.position.surface.SurfacePanel
import com.avi12.intellijsvelte.ui.layout.styleOf
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.position.AnchorNames
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.JPanel

private class PlainWidget(
  override val component: JComponent
) : Widget() {
  override val attributes = emptyMap<String, com.avi12.intellijsvelte.ui.AttributeSetter>()
}

class SurfaceLayerTest {
  private val surface = SurfacePanel()
  private val panel = JPanel()
  private val children = FlexChildren(panel)

  private fun node(
    component: JComponent,
    style: String
  ) = UiNode(0, "panel", PlainWidget(component)).also { it.style = styleOf(style) }

  private fun show(
    nodes: List<UiNode>,
    panelStyle: String = """"paddingTop":0"""
  ) {
    children.change(nodes.mapIndexed { index, node -> ChildEdit.Insert(index, node) }, nodes)
    children.style = styleOf(panelStyle)
    val outer = JPanel(null)
    outer.add(panel)
    panel.setBounds(20, 30, 60, 40)
    surface.content = outer
    surface.setSize(200, 100)
    surface.doLayout()
    panel.doLayout()
    surface.layer.arrange()
  }

  @Test
  fun `a fixed element is placed in the whole surface and keeps its place in the markup`() {
    val fixed = node(box(20, 10), """"position":"fixed","right":0,"bottom":0""")
    val after = node(box(20, 10), "")
    show(listOf(fixed, after))
    assertEquals(Rectangle(180, 90, 20, 10), fixed.component.bounds)
    assertSame(surface.layer, fixed.component.parent)
    assertEquals(0, after.component.y)
    fixed.style = styleOf("")
    children.refresh()
    assertSame(panel, fixed.component.parent)
    assertEquals(0, panel.getComponentZOrder(fixed.component))
  }

  @Test
  fun `an element placed by an anchor may leave its panel, unless the panel is positioned`() {
    val anchor = node(box(60, 40), "")
    anchor.component.anchorNames = AnchorNames(listOf("--a"))
    val tip = node(box(30, 10), """"position":"absolute","positionAnchor":"--a","positionArea":["end","span-right"]""")
    show(listOf(anchor, tip))
    assertEquals(Rectangle(20, 70, 30, 10), tip.component.bounds)
    children.style = styleOf(""""position":"relative"""")
    assertSame(panel, tip.component.parent)
  }

  @Test
  fun `an element that is taken away leaves the surface`() {
    val fixed = node(box(20, 10), """"position":"fixed"""")
    show(listOf(fixed))
    children.change(listOf(ChildEdit.Remove(0)), emptyList())
    assertNull(fixed.component.parent)
    assertEquals(0, panel.componentCount)
  }

  @Test
  fun `the layer is not there between its elements`() {
    show(listOf(node(box(20, 10), """"position":"fixed","left":50,"top":0""")))
    assertEquals(listOf(true, false), listOf(55, 10).map { surface.layer.contains(it, 5) })
  }

  @Test
  fun `a panel that leaves the surface takes its fixed children along`() {
    val fixed = node(box(20, 10), """"position":"fixed"""")
    show(listOf(fixed))
    surface.content = JPanel()
    assertNull(fixed.component.parent)
    surface.content = panel
    assertSame(surface.layer, fixed.component.parent)
  }
}
