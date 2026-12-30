package com.avi12.intellijsvelte.ui.widgets.layout.reveal

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.layout.HeightForWidth
import com.avi12.intellijsvelte.ui.nodes.CommonAttributes
import com.avi12.intellijsvelte.ui.ops.ChildrenDiff
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.motion.MotionFrames
import com.avi12.intellijsvelte.ui.style.motion.ShownPanel
import com.avi12.intellijsvelte.ui.style.motion.timing.Easing
import com.avi12.intellijsvelte.ui.style.motion.transition.Transition
import com.avi12.intellijsvelte.ui.widgets.layout.PanelWidget
import com.avi12.intellijsvelte.ui.widgets.layout.RevealPanel
import com.avi12.intellijsvelte.ui.widgets.layout.RevealWidget
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Container
import java.awt.Dimension
import javax.swing.JPanel

private const val COLUMN = """{"direction":"column"}"""
private const val WIDE = 300
private const val ROOT_HEIGHT = 400
private const val DEEP = 6
private const val SLIDE = 200.0

/** Text of 200 by 10 pixels, which takes a second line in half the width, and counts how often it is asked. */
private class Wrapping :
  JPanel(),
  HeightForWidth {
  var asked = 0

  override fun getPreferredSize(): Dimension {
    asked += 1
    return Dimension(TEXT_WIDTH, LINE)
  }

  override fun getMinimumSize() = Dimension(TEXT_WIDTH / 2, LINE)

  override fun heightAt(width: Int): Int = (LINE * 2).takeIf { width < TEXT_WIDTH } ?: LINE

  companion object {
    const val TEXT_WIDTH = 200
    const val LINE = 10
  }
}

private class WrappingWidget : Widget() {
  override val component = Wrapping()
  override val attributes: Map<String, AttributeSetter>
    get() = emptyMap()
}

@ExtendWith(OnUiThread::class)
class RevealTest {
  private val attributes = CommonAttributes { node -> node.parent?.let { it.widget.childHintsChanged(it.children) } }
  private val text = WrappingWidget()

  private fun node(
    widget: Widget,
    style: String,
    vararg children: UiNode
  ): UiNode {
    val node = UiNode(0, Tag.PANEL, widget)
    val held = children.toList()
    held.forEach { it.parent = node }
    node.children = held
    if (held.isNotEmpty()) {
      widget.childrenChanged(ChildrenDiff.diff(emptyList(), held), held)
    }
    node.style = Style.parse(JsonReader(style).readDocument())
    attributes.paint(node)
    return node
  }

  private fun open(child: UiNode): UiNode {
    val reveal = node(RevealWidget(), "{}", child)
    (reveal.component as RevealPanel).reveal(isOpen = true)
    return reveal
  }

  private fun UiNode.settle(width: Int) {
    fun lay(container: Container) {
      container.doLayout()
      container.components.filterIsInstance<Container>().forEach(::lay)
    }
    component.setSize(width, ROOT_HEIGHT)
    lay(component)
  }

  private fun asksAt(depth: Int): Int {
    var inner = node(text, "{}")
    repeat(depth) { inner = open(node(PanelWidget(), COLUMN, inner)) }
    val root = node(PanelWidget(), COLUMN, inner)
    root.settle(WIDE)
    text.component.asked = 0
    root.settle(WIDE)
    return text.component.asked
  }

  @Test
  fun `each reveal around a component adds no more to a layout than the one before it`() {
    val one = asksAt(1)
    val deep = asksAt(DEEP)
    assertTrue(deep <= one * DEEP, "$one asks at depth 1, $deep at depth $DEEP")
  }

  @Test
  fun `text that wraps has the height of its lines in the first layout`() {
    val reveal = open(node(PanelWidget(), COLUMN, node(text, "{}")))
    node(PanelWidget(), COLUMN, reveal).settle(Wrapping.TEXT_WIDTH / 2)
    assertEquals(Wrapping.LINE * 2, reveal.component.height)
  }

  @Test
  fun `the height a style gives the child is the height of the reveal`() {
    val reveal = open(node(PanelWidget(), """{"direction":"column","height":70}""", node(text, "{}")))
    node(PanelWidget(), COLUMN, reveal).settle(WIDE)
    assertEquals(70, reveal.component.height)
    assertEquals(70, reveal.component.getComponent(0).height)
  }

  @Test
  fun `a closed one takes no height and hides its child`() {
    val reveal = node(RevealWidget(), "{}", node(text, "{}"))
    node(PanelWidget(), COLUMN, reveal).settle(WIDE)
    assertEquals(0, reveal.component.height)
    assertEquals(false, text.component.isVisible)
  }

  @Test
  fun `a slide starts with its first frame, however long the layout before it took`() {
    val shares = mutableListOf<Double>()
    val slide = RevealSlide(ShownPanel()) { shares += it }
    val linear = checkNotNull(Easing.of(listOf("0", "0", "1", "1")))
    slide.start(from = 0.0, target = 1.0, Transition(SLIDE, 0.0, linear))
    val late = MotionFrames.now() + SLIDE
    slide.frame(late)
    slide.frame(late + SLIDE / 2)
    assertEquals(listOf(0.0, 0.5), shares.map { (it * 100).toInt() / 100.0 })
    assertEquals(null, slide.frame(late + SLIDE))
    assertEquals(1.0, shares.last())
    slide.stop()
    assertTrue(MotionFrames.isIdle)
  }

  @Test
  fun `a slide nobody sees any more ends at once`() {
    val box = ShownPanel()
    val shares = mutableListOf<Double>()
    val slide = RevealSlide(box) { shares += it }
    val linear = checkNotNull(Easing.of(listOf("0", "0", "1", "1")))
    slide.start(from = 1.0, target = 0.0, Transition(SLIDE, 0.0, linear))
    box.isOnScreen = false
    assertEquals(null, slide.frame(MotionFrames.now()))
    assertEquals(listOf(0.0), shares)
    slide.stop()
  }
}
