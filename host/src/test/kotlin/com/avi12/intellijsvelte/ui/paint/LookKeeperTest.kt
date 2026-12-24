package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.projects.projectNamed
import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.nodes.NodeRegistry
import com.avi12.intellijsvelte.ui.style.Appearance
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Test
import javax.swing.JRadioButton
import javax.swing.SwingUtilities

private const val ACCENT = 0xFF_E0_10_80.toInt()

class LookKeeperTest {
  private val nodes = NodeRegistry(projectNamed("web")) { _, _, _ -> }
  private var paints = 0

  private fun paint(node: UiNode) {
    LookKeeper.painting(node, ::paint) {
      paints++
      node.widget.styleChanged(node.style)
    }
  }

  // Each step is over, with all it left for later, before the next one starts
  private fun <T> onUi(step: () -> T): T {
    var outcome: Result<T>? = null
    SwingUtilities.invokeAndWait { outcome = runCatching(step) }
    return checkNotNull(outcome).getOrThrow()
  }

  @Test
  fun `a painted look comes back after a theme change, painted once more`() {
    val radio =
      onUi {
        nodes.create(1, Tag.RADIO)
        checkNotNull(nodes[1]).also {
          it.style = Style(appearance = Appearance(accentColor = ACCENT))
          paint(it)
        }
      }

    fun look() = onUi { (radio.component as JRadioButton).ui.javaClass }
    val painted = look()
    val themes =
      onUi {
        radio.component.updateUI()
        (radio.component as JRadioButton).ui.javaClass
      }
    assertNotEquals(painted, themes)
    assertEquals(painted, look())
    assertEquals(2, paints)
  }
}
