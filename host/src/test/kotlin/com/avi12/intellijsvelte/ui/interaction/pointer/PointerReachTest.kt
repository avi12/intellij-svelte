package com.avi12.intellijsvelte.ui.interaction.pointer

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Interaction
import com.avi12.intellijsvelte.ui.style.PointerEvents
import com.avi12.intellijsvelte.ui.widgets.layout.StyledPanel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Component
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.JTextField

@ExtendWith(OnUiThread::class)
class PointerReachTest {
  private val holder = StyledPanel().apply { layout = null }
  private val below = PointedCheckBox()
  private val above = StyledPanel().apply { layout = null }

  init {
    holder.setBounds(0, 0, 100, 100)
    below.setBounds(0, 0, 100, 100)
    above.setBounds(0, 0, 100, 100)
    holder.add(above)
    holder.add(below)
  }

  private fun say(
    component: JComponent,
    interaction: Interaction
  ) = PointerReach.set(component, PointerReach.of(interaction))

  private fun targetAt(
    x: Int,
    y: Int
  ): Component? = holder.findComponentAt(x, y)

  @Test
  fun `the pointer finds what is under an element with pointer-events none`() {
    assertEquals(above, targetAt(10, 10))
    say(above, Interaction(pointerEvents = PointerEvents.NONE))
    assertEquals(below, targetAt(10, 10))
    say(above, Interaction())
    assertEquals(above, targetAt(10, 10))
  }

  @Test
  fun `an element inside that asks for the pointer still gets it`() {
    val inner = PointedCheckBox()
    inner.setBounds(20, 20, 30, 30)
    above.add(inner)
    say(above, Interaction(pointerEvents = PointerEvents.NONE))
    assertEquals(below, targetAt(25, 25), "a part that says nothing goes with its element")

    say(inner, Interaction(pointerEvents = PointerEvents.AUTO))
    assertEquals(inner, targetAt(25, 25))
    assertEquals(below, targetAt(5, 5))

    val link = PointedLink { }
    link.setBounds(60, 60, 30, 30)
    above.add(link)
    say(link, Interaction(pointerEvents = PointerEvents.AUTO))
    assertEquals(below, targetAt(75, 75), "a link is only where its text is")
  }

  @Test
  fun `nothing inside an inert element is found, whatever it asks for`() {
    val inner = PointedCheckBox()
    inner.setBounds(20, 20, 30, 30)
    above.add(inner)
    say(above, Interaction(isInert = true))
    say(inner, Interaction(pointerEvents = PointerEvents.AUTO))
    assertEquals(below, targetAt(25, 25))
  }

  @Test
  fun `an inert element takes no focus and gives each part back what it had`() {
    val field = JTextField()
    val label = StyledPanel().apply { isFocusable = false }
    above.add(field)
    above.add(label)

    Inertness.apply(above, true)
    Inertness.apply(above, true)
    assertFalse(field.isFocusable)

    Inertness.apply(above, false)
    assertTrue(field.isFocusable)
    assertFalse(label.isFocusable)
  }

  @Test
  fun `a click goes to what is under`() {
    var clicks = 0
    above.addMouseListener(object : MouseAdapter() {})
    below.addMouseListener(
      object : MouseAdapter() {
        override fun mousePressed(event: MouseEvent) {
          clicks++
        }
      }
    )
    say(above, Interaction(pointerEvents = PointerEvents.NONE))
    val target = checkNotNull(targetAt(10, 10))
    target.dispatchEvent(MouseEvent(target, MouseEvent.MOUSE_PRESSED, 0, 0, 10, 10, 1, false, MouseEvent.BUTTON1))
    assertEquals(1, clicks)
  }
}
