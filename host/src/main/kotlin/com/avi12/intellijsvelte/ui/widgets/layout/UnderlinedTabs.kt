package com.avi12.intellijsvelte.ui.widgets.layout

import com.intellij.ide.ui.laf.darcula.ui.DarculaTabbedPaneUI
import com.intellij.util.ui.JBUI
import java.awt.Graphics
import javax.swing.JTabbedPane
import javax.swing.SwingUtilities

private const val UI_PROPERTY = "UI"

/**
 * The IDE's tabs with the selected one underlined, whatever the theme draws tabs as (some draw it as a filled box):
 * only the painting of a tab differs, so keys, focus and accessibility are the native control's.
 */
internal class UnderlinedTabsUI : DarculaTabbedPaneUI() {
  override fun paintTabBackground(
    g: Graphics,
    tabPlacement: Int,
    tabIndex: Int,
    x: Int,
    y: Int,
    w: Int,
    h: Int,
    isSelected: Boolean
  ) = Unit

  override fun paintTabBorder(
    g: Graphics,
    tabPlacement: Int,
    tabIndex: Int,
    x: Int,
    y: Int,
    w: Int,
    h: Int,
    isSelected: Boolean
  ) {
    if (!isSelected) {
      return
    }
    g.color = JBUI.CurrentTheme.TabbedPane.ENABLED_SELECTED_COLOR
    val selectionHeight = JBUI.CurrentTheme.TabbedPane.SELECTION_HEIGHT
    val thickness = selectionHeight.get()
    g.fillRect(x, y + h - thickness, w, thickness)
  }
}

/** Underlines this pane's selected tab, and keeps doing so when a change of theme gives the pane another UI. */
internal fun underlineTabs(pane: JTabbedPane) {
  val isUnderlined = pane.ui is UnderlinedTabsUI
  if (isUnderlined) {
    return
  }
  pane.setUI(UnderlinedTabsUI())
  pane.addPropertyChangeListener(UI_PROPERTY) { event ->
    val isReplaced = event.newValue !is UnderlinedTabsUI
    if (isReplaced) {
      SwingUtilities.invokeLater { pane.setUI(UnderlinedTabsUI()) }
    }
  }
}
