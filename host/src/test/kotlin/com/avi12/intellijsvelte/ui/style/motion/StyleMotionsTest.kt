package com.avi12.intellijsvelte.ui.style.motion

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.BorderLayout
import java.awt.Component
import java.awt.Dimension
import java.awt.event.HierarchyEvent
import javax.swing.JPanel
import javax.swing.SwingUtilities

private const val WAIT_MILLIS = 40L

/** A panel that says it is on the screen, which a test has none of. */
internal class ShownPanel : JPanel(BorderLayout()) {
  var isOnScreen = true

  override fun isShowing(): Boolean = isOnScreen && isVisible

  /** Tells the listeners of [component] that it came on the screen or left it. */
  fun announce(component: Component) =
    component.dispatchEvent(
      HierarchyEvent(
        component,
        HierarchyEvent.HIERARCHY_CHANGED,
        component,
        this,
        HierarchyEvent.SHOWING_CHANGED.toLong()
      )
    )
}

internal class ShownWidget : Widget() {
  override val component = ShownPanel()
  override val attributes: Map<String, AttributeSetter>
    get() = emptyMap()
}

@ExtendWith(OnUiThread::class)
class StyleMotionsTest {
  private val parent = ShownPanel()
  private val widget = ShownWidget()
  private val node = UiNode(1, Tag.PANEL, widget)
  private var painted = 0

  init {
    parent.add(widget.component)
  }

  private fun set(text: String) =
    StyleMotions.set(node, JsonReader(text).readDocument()) {
      painted += 1
      it.component.isVisible = !it.style.isHidden
      it.component.preferredSize = Dimension(it.style.width ?: 0, it.style.height ?: NATURAL_HEIGHT)
    }

  private val moving = "\"transitions\":[\"all 10000 0 0 1 1 0\"]"

  @Test
  fun `a style that asks for no motion is taken at once and leaves no timer`() {
    set("""{"width":10}""")
    set("""{"width":90}""")
    assertEquals(90, node.style.width)
    assertEquals(2, painted)
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `a change moves while the element is on the screen, and stops with the style that ends it`() {
    set("{\"width\":0,$moving}")
    assertTrue(MotionFrames.isIdle)
    set("{\"width\":100,$moving}")
    assertEquals(0, node.style.width)
    assertFalse(MotionFrames.isIdle)
    set("""{"width":100}""")
    assertEquals(100, node.style.width)
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `a change nobody sees is taken at once`() {
    set("{\"width\":0,$moving}")
    parent.isOnScreen = false
    set("{\"width\":100,$moving}")
    assertEquals(100, node.style.width)
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `an animation waits on its first keyframe until its element is on the screen`() {
    parent.isOnScreen = false
    val frames = """"keyframes":{"0":{"width":5},"100":{"width":50}}"""
    set("""{"width":50,"animationDuration":10000,$frames}""")
    assertEquals(5, node.style.width)
    assertTrue(MotionFrames.isIdle)
    Thread.sleep(WAIT_MILLIS)
    parent.isOnScreen = true
    parent.announce(widget.component)
    assertEquals(5, node.style.width)
    assertFalse(MotionFrames.isIdle)
    set("{}")
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `an element that comes to be displayed enters from its starting style`() {
    set("""{"display":"none"}""")
    set("{\"width\":80,\"startingStyle\":{\"width\":20},$moving}")
    assertTrue(node.component.isVisible)
    assertEquals(20, node.style.width)
    assertFalse(MotionFrames.isIdle)
    set("{}")
  }

  @Test
  fun `a height moves to the one its content asks for, once keywords may`() {
    val rule = "\"interpolateSize\":\"allow-keywords\",\"transitions\":[\"height 20 0 0 1 1 0\"]"
    parent.setSize(PARENT_SIDE, PARENT_SIDE)
    parent.layout = BorderLayout()
    parent.remove(widget.component)
    parent.add(widget.component, BorderLayout.NORTH)
    set("{\"height\":10,$rule}")
    parent.doLayout()
    set("{$rule}")
    assertEquals(10, node.style.height)
    val driver = checkNotNull(node.motion)
    driver.frame(MotionFrames.now() + 10)
    // The parent of a test has no window above it to lay it out, so the driver measured what it had
    assertTrue(checkNotNull(node.style.height) in 10..NATURAL_HEIGHT)
    driver.frame(MotionFrames.now() + 20)
    assertEquals(null, node.style.height)
    set("{}")
  }

  @Test
  fun `a size of its own for a word is measured with no other leave`() {
    val rule = "\"transitions\":[\"height 20 0 0 1 1 0\"]"
    widget.component.setSize(PARENT_SIDE, 30)
    set("{\"height\":30,$rule}")
    set("{\"height\":\"calc-size(auto, size * 2)\",$rule}")
    assertEquals(30, node.style.height)
    assertFalse(MotionFrames.isIdle)
    set("{}")
  }

  @Test
  fun `what starts in one event starts at one moment`() {
    val first = MotionFrames.now()
    Thread.sleep(WAIT_MILLIS)
    assertEquals(first, MotionFrames.now())
    SwingUtilities.invokeLater { }
  }

  private companion object {
    const val NATURAL_HEIGHT = 60
    const val PARENT_SIDE = 400
  }
}
