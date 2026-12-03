package com.avi12.intellijsvelte.ui.widgets.collection

/** How the app names the cell of a row: `src/components/widget/cell-keys.ts` spells the same keys. */
internal object CellKeys {
  fun item(index: Int): String = index.toString()

  fun table(
    row: Int,
    column: Int
  ): String = "$row:$column"
}
