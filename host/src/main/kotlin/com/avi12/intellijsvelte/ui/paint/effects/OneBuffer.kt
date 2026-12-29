package com.avi12.intellijsvelte.ui.paint.effects

import java.awt.Container
import java.awt.Graphics
import javax.swing.JComponent

/**
 * Paints a component straight to [g]. Swing tells what it paints itself that a buffer is in use; what is painted from
 * here is not told, and a panel would then paint through Swing's shared buffer, with what another element left in it.
 * The window's own buffer is enough for all of it.
 */
internal fun JComponent.paintUnbuffered(g: Graphics) {
  leaveBuffers(this)
  paint(g)
}

private fun leaveBuffers(container: Container) {
  val isBuffered = (container as? JComponent)?.isDoubleBuffered == true
  if (isBuffered) {
    container.isDoubleBuffered = false
  }
  for (index in 0 until container.componentCount) {
    (container.getComponent(index) as? Container)?.let(::leaveBuffers)
  }
}
