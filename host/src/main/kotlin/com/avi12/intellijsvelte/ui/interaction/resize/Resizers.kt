package com.avi12.intellijsvelte.ui.interaction.resize

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import javax.swing.JComponent

private const val RESIZER = "intellij-svelte.resizer"
private const val INSET = 3
private val LINES = listOf(4, 8)
private val LINE_COLOR = JBColor.namedColor("Component.infoForeground", JBColor(0x818594, 0x868A91))

/** The components the user can resize, and the size each was given. */
internal object Resizers {
  /** The `style` attribute with the size the user dragged [component] to. */
  fun sized(
    component: JComponent,
    style: JsonValue
  ): JsonValue = of(component)?.size?.over(style) ?: style

  /** Lets the user resize [component] as [style] says; [onResized] gives it its new size. */
  fun apply(
    component: JComponent,
    style: Style,
    onResized: () -> Unit
  ) {
    val isAsked = style.interaction.resizing != null
    val resizer = of(component) ?: Resizer(component, onResized).takeIf { isAsked } ?: return
    component.putClientProperty(RESIZER, resizer)
    resizer.restyle(style)
  }

  fun isResizable(component: JComponent): Boolean = of(component)?.ways != null

  /** The two slanted lines in the corner, over whatever is inside. */
  fun paintGrip(
    component: JComponent,
    g: Graphics
  ) {
    if (!isResizable(component)) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = LINE_COLOR
      val right = component.width - JBUI.scale(INSET)
      val bottom = component.height - JBUI.scale(INSET)
      for (length in LINES) {
        pen.drawLine(right - JBUI.scale(length), bottom, right, bottom - JBUI.scale(length))
      }
    } finally {
      pen.dispose()
    }
  }

  private fun of(component: JComponent) = component.getClientProperty(RESIZER) as? Resizer
}
