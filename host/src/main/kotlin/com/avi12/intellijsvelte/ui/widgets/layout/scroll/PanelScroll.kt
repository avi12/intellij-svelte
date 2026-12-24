package com.avi12.intellijsvelte.ui.widgets.layout.scroll

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.style.BoxStyle
import com.avi12.intellijsvelte.ui.style.Containment
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.ScrollbarWidth
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.util.ui.JBUI
import javax.swing.JComponent

/**
 * `overflow: auto` and `scroll` on a panel: a scroll pane inside its border, around everything it holds. The padding
 * scrolls with the content, as on the web.
 */
internal class PanelScroll(
  private val panel: JComponent
) {
  private val content = ScrolledContent()
  private val pane = PanelScrollPane(content)

  /** Where the panel's children belong. */
  val holder: JComponent
    get() = content.takeIf { pane.parent === panel } ?: panel

  /** Puts the scroll pane in, or takes it out, when the style changes its mind; [holder] is another one then. */
  fun update(
    style: Style,
    move: () -> Unit
  ) {
    val isScrolling = isScrolling(style)
    val isIn = pane.parent === panel
    val isMoving = isScrolling != isIn
    if (isMoving) {
      pane.takeIf { isScrolling }?.let(panel::add) ?: panel.remove(pane)
      move()
    }
    if (isScrolling) {
      restyle(style)
    }
  }

  /** What the children are laid out by: the pane takes the rest of the panel's style. */
  fun inner(style: Style): Style =
    style.takeIf { holder === panel } ?: style.copy(box = style.box.copy(containment = Containment()))

  private fun restyle(style: Style) {
    val room = style.padding
    val frame = panel.layout as? FlexLayout ?: return
    frame.panel = Style(box = BoxStyle(containment = style.box.containment))
    val overPadding = Edges(-room.top, -room.right, -room.bottom, -room.left)
    frame.setStyle(pane, Style(grow = 1.0, margin = overPadding, minWidth = 0, minHeight = 0))
    content.overflow = style.box.overflow
    content.border = JBUI.Borders.empty(room.top, room.left, room.bottom, room.right)
    pane.scrollBy(style.interaction.scroll)
    val look = ScrollbarLook.from(style)
    ScrollbarPainter.apply(pane, look)
    pane.showBars(isNever = look.width == ScrollbarWidth.NONE)
  }

  private fun isScrolling(style: Style): Boolean {
    val isPartOfTable = style.display == Display.TABLE_ROW || style.display.isTableGroup
    return style.box.overflow.isScrolling && style.display != Display.CONTENTS && !isPartOfTable
  }
}
