package com.avi12.intellijsvelte.ui.nodes

/** A widget whose rows are drawn from the app's cells: it measures and repaints them once a commit has applied. */
internal interface CellOwner {
  fun commitApplied()
}
