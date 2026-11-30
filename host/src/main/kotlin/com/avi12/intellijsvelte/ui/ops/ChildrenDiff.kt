package com.avi12.intellijsvelte.ui.ops

internal sealed interface ChildEdit<out Item> {
  data class Remove(
    val index: Int
  ) : ChildEdit<Nothing>

  data class Insert<Item>(
    val index: Int,
    val item: Item
  ) : ChildEdit<Item>
}

/**
 * Turns one ordered child list into another with removals and insertions, each index being a position in the list
 * as the edits before it left it. A child that stays where it is gets no edit, so its component keeps its focus.
 */
internal object ChildrenDiff {
  fun <Item> diff(
    current: List<Item>,
    next: List<Item>
  ): List<ChildEdit<Item>> {
    val edits = mutableListOf<ChildEdit<Item>>()
    val working = current.toMutableList()
    val kept = next.toSet()
    for (index in working.indices.reversed()) {
      if (working[index] !in kept) {
        working.removeAt(index)
        edits += ChildEdit.Remove(index)
      }
    }
    next.forEachIndexed { index, item ->
      val isInPlace = index < working.size && working[index] == item
      if (isInPlace) {
        return@forEachIndexed
      }
      val formerIndex = working.indexOf(item)
      val isPresent = formerIndex >= 0
      if (isPresent) {
        working.removeAt(formerIndex)
        edits += ChildEdit.Remove(formerIndex)
      }
      working.add(index, item)
      edits += ChildEdit.Insert(index, item)
    }
    return edits
  }

  fun <Item> apply(
    current: List<Item>,
    edits: List<ChildEdit<Item>>
  ): List<Item> {
    val working = current.toMutableList()
    for (edit in edits) {
      when (edit) {
        is ChildEdit.Remove -> working.removeAt(edit.index)
        is ChildEdit.Insert -> working.add(edit.index, edit.item)
      }
    }
    return working
  }
}
