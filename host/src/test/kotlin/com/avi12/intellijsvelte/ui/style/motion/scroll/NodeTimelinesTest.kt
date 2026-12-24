package com.avi12.intellijsvelte.ui.style.motion.scroll

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.style.ScrollPadding
import com.avi12.intellijsvelte.ui.style.ScrollStyle
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.motion.MotionFrames
import com.avi12.intellijsvelte.ui.style.motion.StyleMotions
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Dimension
import java.awt.Point
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.JScrollPane

private class Shown : JPanel(null) {
  override fun isShowing() = true
}

private class Holder(
  override val component: JComponent
) : Widget() {
  override val attributes: Map<String, AttributeSetter>
    get() = emptyMap()
}

@ExtendWith(OnUiThread::class)
class NodeTimelinesTest {
  private val content = Shown().apply { preferredSize = Dimension(100, 500) }
  private val scroller = JScrollPane(content)
  private val pane = node(1, Tag.SCROLL_PANE, scroller)
  private val list = node(2, Tag.PANEL, content)
  private val card = node(3, Tag.PANEL, Shown().apply { setBounds(0, 200, 100, 40) })
  private val bar = node(4, Tag.PANEL, Shown())
  private val root = node(5, Tag.PANEL, Shown())

  init {
    scroller.setSize(100, 100)
    scroller.viewport.setSize(100, 100)
    content.setSize(100, 500)
    content.add(card.component)
    root.component.add(scroller)
    root.component.add(bar.component)
    link(root, pane, bar)
    link(pane, list)
    link(list, card)
  }

  private fun node(
    id: Int,
    tag: String,
    component: JComponent
  ) = UiNode(id, tag, Holder(component))

  private fun link(
    parent: UiNode,
    vararg children: UiNode
  ) {
    parent.children = children.asList()
    children.forEach { it.parent = parent }
  }

  private fun set(
    node: UiNode,
    text: String
  ) = StyleMotions.set(node, JsonReader(text).readDocument()) {}

  private fun animated(timeline: String) =
    """{"animationEasing":["0","0","1","1"],"animationFill":"both","animationTimeline":$timeline,
      "keyframes":{"0":{"width":0},"100":{"width":100}}}"""

  private fun scrollTo(offset: Int) {
    scroller.viewport.viewPosition = Point(0, offset)
  }

  @Test
  fun `an element follows the pane it is in, with no timer`() {
    set(card, animated("""{"kind":"scroll","scroller":"nearest","axis":"block"}"""))
    checkNotNull(card.motion).frame(MotionFrames.now())
    MotionFrames.leave(checkNotNull(card.motion))
    scrollTo(100)
    assertEquals(25, card.style.width)
    scrollTo(400)
    assertEquals(100, card.style.width)
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `an element follows its own way through the pane`() {
    set(card, animated("""{"kind":"view","axis":"block"}"""))
    scrollTo(170)
    assertEquals(50, card.style.width)
  }

  @Test
  fun `an element beside the pane follows it by a name an element around both shares`() {
    set(root, """{"timelineScope":"--list"}""")
    set(pane, """{"scrollTimelineName":"--list","scrollTimelineAxis":"y"}""")
    set(bar, animated("""{"kind":"named","name":"--list"}"""))
    scrollTo(200)
    assertEquals(50, bar.style.width)
  }

  @Test
  fun `a style that no longer asks lets go of the pane`() {
    val listeners = scroller.viewport.changeListeners.size
    set(card, animated("""{"kind":"scroll","scroller":"nearest","axis":"block"}"""))
    assertEquals(listeners + 1, scroller.viewport.changeListeners.size)
    set(card, """{"width":3}""")
    assertEquals(listeners, scroller.viewport.changeListeners.size)
  }

  @Test
  fun `the room a pane keeps at its ends takes the visible part in`() {
    val area = ScrollArea(JPanel(null).apply { preferredSize = Dimension(100, 500) })
    area.scrollBy(ScrollStyle(padding = ScrollPadding(top = Length.Linear(20.0), bottom = Length.Linear(10.0))))
    area.viewport.setSize(100, 100)
    val inside = JPanel().apply { setBounds(0, 200, 100, 40) }
    (area.viewport.view as JPanel).add(inside)
    val geometry = checkNotNull(LiveTimeline(area.viewport, isVertical = true, inside).geometry())
    assertEquals(110.0 to 220.0, geometry.endsOf(ScrollRange()))
  }
}
