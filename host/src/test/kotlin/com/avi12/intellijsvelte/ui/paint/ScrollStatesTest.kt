package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.ui.OnUiThread
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Dimension
import java.awt.Point
import javax.swing.JPanel
import javax.swing.JScrollPane

private const val PANE = 100
private const val CONTENT = 300

@ExtendWith(OnUiThread::class)
class ScrollStatesTest {
  private val active = mutableSetOf<HostState>()
  private val pane =
    JScrollPane(JPanel().apply { preferredSize = Dimension(PANE / 2, CONTENT) }).apply {
      setSize(PANE, PANE)
      doLayout()
      viewport.doLayout()
    }

  @Test
  fun `a scroll pane says where it can go and where it went last`() {
    ScrollStates(pane) { state, isOn ->
      if (isOn) {
        active += state
      } else {
        active -= state
      }
    }
    assertEquals(setOf(HostState.SCROLLABLE_BOTTOM), active)
    pane.viewport.viewPosition = Point(0, PANE)
    val between = setOf(HostState.SCROLLABLE_TOP, HostState.SCROLLABLE_BOTTOM, HostState.SCROLLED_BOTTOM)
    assertEquals(between, active)
    pane.viewport.viewPosition = Point(0, 0)
    assertEquals(setOf(HostState.SCROLLABLE_BOTTOM, HostState.SCROLLED_TOP), active)
  }

  @Test
  fun `the states that hold are told again to one who starts to listen`() {
    val told = mutableListOf<String>()
    val tell = HostStateReporter.install(JPanel(), pane) { _, payload -> told += JsonWriter.write(payload) }
    told.clear()
    tell()
    assertEquals(listOf("""{"states":["scrollable-bottom"]}"""), told)
  }

  @Test
  fun `a sticky element says at which side it is held, and lets go of it`() {
    val element = JPanel()
    StuckStates.follow(element) { state, isOn ->
      if (isOn) {
        active += state
      } else {
        active -= state
      }
    }
    element.setLocation(0, PANE)
    StuckStates.note(element, Point(0, PANE / 2))
    assertEquals(setOf(HostState.STUCK_TOP), active)
    StuckStates.note(element, Point(0, PANE))
    assertEquals(emptySet<HostState>(), active)
  }
}
