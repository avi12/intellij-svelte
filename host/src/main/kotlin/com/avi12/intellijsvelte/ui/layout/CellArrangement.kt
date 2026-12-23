package com.avi12.intellijsvelte.ui.layout

import java.awt.Component
import java.awt.Container
import java.awt.Dimension
import java.awt.GridBagConstraints

/** A grid laid out as `GridBagLayout` does, with percent widths, and fitted when the panel is short of what it asks. */
internal class CellArrangement(
  cells: Map<Component, Cell>,
  constraintsOf: (Component) -> GridBagConstraints
) {
  private val shares = WidthShares(cells)
  private val short = ShortArrangement(cells, constraintsOf)

  fun forget(child: Component) = shares.forget(child)

  /** Places [children] in [parent], which asks for [wanted]; [arrangeCells] lays out a panel that has that much room. */
  fun arrange(
    parent: Container,
    children: List<Component>,
    wanted: Dimension,
    arrangeCells: () -> Unit
  ) {
    shares.resolve(parent)
    val isShort = parent.width < wanted.width || parent.height < wanted.height
    if (isShort) {
      short.grid(parent, children)
    } else {
      arrangeCells()
    }
    shares.hold(parent)
  }
}
