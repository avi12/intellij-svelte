package com.avi12.intellijsvelte.dev.lookup

/**
 * What an open completion list shows when a hot update asks again: the item picked (by its lookup string, the only
 * thing that survives a new answer) is picked again once it is back, and nothing is moved when it is gone or already
 * picked.
 */
internal object LookupSelection {
  /** The index of [selected] in [items] when the pick has to move there, else null. */
  fun restoredIndex(
    selected: String?,
    current: String?,
    items: List<String>
  ): Int? {
    selected ?: return null
    val isPicked = selected == current
    if (isPicked) {
      return null
    }
    return items.indexOf(selected).takeIf { it >= 0 }
  }
}
