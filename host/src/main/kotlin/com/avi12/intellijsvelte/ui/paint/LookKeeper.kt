package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.UiNode
import java.awt.EventQueue
import javax.swing.JComponent

private const val KEEPER = "intellij-svelte.lookKeeper"
private const val UI_PROPERTY = "UI"

/**
 * Keeps what a stylesheet painted through a theme change, which gives every component the theme's own look and feel:
 * a check box would lose its accent color until its style changed again.
 */
internal class LookKeeper private constructor(
  private val repaint: () -> Unit
) {
  private var isPainting = false

  private fun during(paint: () -> Unit) {
    isPainting = true
    try {
      paint()
    } finally {
      isPainting = false
    }
  }

  private fun replaced() {
    // The component is still taking the new look in
    if (!isPainting) {
      EventQueue.invokeLater(repaint)
    }
  }

  companion object {
    /** Runs [paint] for [node], and [repaint] each time something else changes the look of its control. */
    fun painting(
      node: UiNode,
      repaint: (UiNode) -> Unit,
      paint: () -> Unit
    ) {
      val control = node.widget.control
      val keeper = control.getClientProperty(KEEPER) as? LookKeeper ?: install(control) { repaint(node) }
      keeper.during(paint)
    }

    private fun install(
      control: JComponent,
      repaint: () -> Unit
    ): LookKeeper {
      val keeper = LookKeeper(repaint)
      control.putClientProperty(KEEPER, keeper)
      control.addPropertyChangeListener(UI_PROPERTY) { keeper.replaced() }
      return keeper
    }
  }
}
