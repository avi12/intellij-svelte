package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.InterestDelays
import com.intellij.ide.TooltipEvent
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.event.MouseEvent
import javax.swing.JLabel
import javax.swing.JPanel

@ExtendWith(OnUiThread::class)
class PatientTooltipTest {
  private val owner = JPanel().apply { setSize(40, 20) }
  private var delays = InterestDelays(start = 700, end = 300)
  private val tooltip = PatientTooltip(owner, JLabel("tip")) { delays }

  private fun canHide(x: Int): Boolean {
    val move = MouseEvent(owner, MouseEvent.MOUSE_MOVED, 0, 0, x, 5, 0, false)
    return tooltip.canAutohideOn(TooltipEvent(move, false, null, null))
  }

  @Test
  fun `the pointer rests as long as the style says`() {
    assertEquals(700, tooltip.showDelay)
    assertEquals(700, tooltip.initialReshowDelay)
    delays = delays.copy(start = 0)
    assertEquals(0, tooltip.showDelay)
  }

  @Test
  fun `the tooltip stays while the pointer is over its owner, and for its wait after`() {
    assertFalse(canHide(5))
    assertFalse(canHide(100), "the wait only starts")
    assertFalse(canHide(5), "the pointer came back")
    delays = delays.copy(end = null)
    assertTrue(canHide(100))
  }
}
