package com.avi12.intellijsvelte.ui.paint

import com.intellij.ui.JBColor
import java.awt.Component
import java.awt.Graphics
import javax.swing.Icon

/** The outline of a mark the user has not set, in the theme's own line color. */
internal val MARK_LINE = JBColor.namedColor("Component.borderColor", JBColor(0x9AA0A6, 0x6F737A))
internal val MARK_DISABLED = JBColor(0xD0D0D0, 0x4A4D50)

/** `appearance: none` on a check box or a radio: the text alone, for the stylesheet to draw what is chosen. */
internal object NoMark : Icon {
  override fun getIconWidth() = 0

  override fun getIconHeight() = 0

  override fun paintIcon(
    c: Component?,
    g: Graphics?,
    x: Int,
    y: Int
  ) = Unit
}
