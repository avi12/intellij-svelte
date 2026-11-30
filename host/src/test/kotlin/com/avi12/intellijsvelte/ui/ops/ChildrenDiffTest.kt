package com.avi12.intellijsvelte.ui.ops

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ChildrenDiffTest {
  private fun edits(
    current: List<Int>,
    next: List<Int>
  ): List<ChildEdit<Int>> {
    val edits = ChildrenDiff.diff(current, next)
    assertEquals(next, ChildrenDiff.apply(current, edits), "$current -> $next")
    return edits
  }

  @Test
  fun `the same list needs no edit`() {
    assertEquals(emptyList<ChildEdit<Int>>(), edits(listOf(1, 2, 3), listOf(1, 2, 3)))
    assertEquals(emptyList<ChildEdit<Int>>(), edits(emptyList(), emptyList()))
  }

  @Test
  fun `appending and inserting leave the others alone`() {
    assertEquals(listOf(ChildEdit.Insert(2, 3)), edits(listOf(1, 2), listOf(1, 2, 3)))
    assertEquals(listOf(ChildEdit.Insert(1, 9)), edits(listOf(1, 2), listOf(1, 9, 2)))
    assertEquals(listOf(ChildEdit.Insert(0, 5), ChildEdit.Insert(1, 6)), edits(emptyList(), listOf(5, 6)))
  }

  @Test
  fun `removing takes the later ones first so indexes hold`() {
    assertEquals(listOf(ChildEdit.Remove(3), ChildEdit.Remove(1)), edits(listOf(1, 2, 3, 4), listOf(1, 3)))
    assertEquals(listOf(ChildEdit.Remove(1), ChildEdit.Remove(0)), edits(listOf(1, 2), emptyList()))
  }

  @Test
  fun `a move is a removal and an insertion of that child only`() {
    assertEquals(listOf(ChildEdit.Remove(2), ChildEdit.Insert(0, 3)), edits(listOf(1, 2, 3), listOf(3, 1, 2)))
  }

  @Test
  fun `every mix of kept, moved, added and removed children ends as asked`() {
    val lists =
      listOf(listOf(1, 2, 3, 4), listOf(4, 3, 2, 1), listOf(2, 5, 1), listOf(6), emptyList(), listOf(3, 1, 7, 2))
    for (current in lists) {
      for (next in lists) {
        edits(current, next)
      }
    }
  }
}
