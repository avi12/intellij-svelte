package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.columns.ColumnsArrangement
import com.avi12.intellijsvelte.ui.layout.flex.FlexArrangement
import com.avi12.intellijsvelte.ui.layout.floats.FloatArrangement
import com.avi12.intellijsvelte.ui.layout.grid.GridArrangement
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style

/** How a panel of this style lays out [items]: by its `display`, and a block panel by its columns and its floats. */
internal fun arrangementOf(
  panel: Style,
  items: List<LayoutItem>,
  measures: Measures
): Arrangement =
  when {
    panel.display == Display.GRID -> GridArrangement(panel, items, measures)
    panel.display == Display.BLOCK && panel.columns.isSet -> columnsOf(panel, items, measures)
    panel.display == Display.BLOCK -> blockOf(panel, items, measures)
    else -> FlexArrangement(panel, items, measures)
  }

// Between the children of one column there is no gap, only between the columns and their rows
private fun columnsOf(
  panel: Style,
  items: List<LayoutItem>,
  measures: Measures
): Arrangement {
  val column = panel.copy(rowGap = 0, box = panel.box.copy(rowGap = null))
  return ColumnsArrangement(panel, items) { blockOf(column, it, measures) }
}

private fun blockOf(
  panel: Style,
  items: List<LayoutItem>,
  measures: Measures
): Arrangement {
  val hasFloats = items.any { it.style.flow.float != null }
  if (!hasFloats) {
    return FlexArrangement(panel, items, measures)
  }
  return FloatArrangement(panel, items) { FlexArrangement(panel, listOf(it), measures) }
}
