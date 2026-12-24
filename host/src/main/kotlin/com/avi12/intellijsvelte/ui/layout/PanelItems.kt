package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.isKeepingRoom
import java.awt.Component
import java.awt.Container
import javax.swing.JComponent

/** Whether a component takes part in its panel's layout: one that is only `visibility: hidden` keeps its place. */
internal val Component.isLaidOut: Boolean
  get() = isVisible || (this as? JComponent)?.isKeepingRoom == true

/** What a panel lays out, by the children's `order`; a positioned child that is out of the flow is placed after them. */
internal fun FlexLayout.itemsOf(panel: Container): List<LayoutItem> =
  spreadOut(panel).filter { !it.style.placement.isOutOfFlow }.sortedBy { it.style.placement.order }

/** Whether a panel is `display: contents` in one that lays its children out in its place. */
internal fun FlexLayout.isDissolved(panel: Container): Boolean =
  this.panel.display == Display.CONTENTS && panel.parent?.layout is FlexLayout

/** Whether what is in a panel has its places from the one around it: it has no box, or it is a part of a table. */
internal fun FlexLayout.isPlacedAbove(panel: Container): Boolean {
  val outer = (panel.parent?.layout as? FlexLayout)?.panel?.display
  val display = this.panel.display
  val isRow = display == Display.TABLE_ROW || display.isTableGroup
  val isInTable = outer == Display.TABLE || outer?.isTableGroup == true
  return isDissolved(panel) || (isRow && isInTable)
}

// A `display: contents` child leaves its own children to the panel. It lies over all of it, so their places are the same
private fun FlexLayout.spreadOut(panel: Container): List<LayoutItem> =
  panel.components.filter { it.isLaidOut }.flatMap { child ->
    val inner = ((child as? Container)?.layout as? FlexLayout)?.takeIf { it.isDissolved(child as Container) }
    inner?.spreadOut(child as Container) ?: listOf(LayoutItem(child, styleOf(child) ?: Style()))
  }

/** Lays the `display: contents` children over the whole panel, where their own children are placed. */
internal fun FlexLayout.spreadDissolved(panel: Container) {
  for (child in panel.components.filterIsInstance<Container>()) {
    val inner = child.layout as? FlexLayout ?: continue
    if (inner.isDissolved(child)) {
      child.setBounds(0, 0, panel.width, panel.height)
      inner.spreadDissolved(child)
    }
  }
}
