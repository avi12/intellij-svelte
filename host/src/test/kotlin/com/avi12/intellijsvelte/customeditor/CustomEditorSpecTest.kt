package com.avi12.intellijsvelte.customeditor

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class CustomEditorSpecTest {
  private fun parse(
    title: String,
    placement: String
  ) = CustomEditorSpec.parseAll(
    """[{"provider":"csv","filePatterns":["*.csv"],"title":"$title","placement":"$placement"}]"""
  )

  @Test
  fun `reads the editors the build describes`() {
    val spec = parse("Table", "replace").getValue("csv")
    assertEquals(CustomEditorShape("csv", "Table", EditorPlacement.REPLACE), spec.shape)
    assertTrue(spec.covers("data.CSV"))
    assertFalse(spec.covers("data.txt"))
  }

  @Test
  fun `a title alone rebuilds only a file whose tab labels copy it`() {
    val shown = setOf(parse("Table", "replace").getValue("csv").shape)
    val renamed = setOf(parse("Grid", "replace").getValue("csv").shape)
    assertFalse(isRebuildNeeded(renamed, shown, isTitleCopied = false))
    assertTrue(isRebuildNeeded(renamed, shown, isTitleCopied = true))
  }

  @Test
  fun `a changed placement or match rebuilds, and neither changed does not`() {
    val shown = setOf(parse("Table", "replace").getValue("csv").shape)
    assertTrue(isRebuildNeeded(setOf(parse("Table", "beside").getValue("csv").shape), shown, isTitleCopied = false))
    assertTrue(isRebuildNeeded(emptySet(), shown, isTitleCopied = false))
    assertFalse(isRebuildNeeded(shown, shown, isTitleCopied = true))
  }

  @Test
  fun `anything else is no editors`() {
    assertTrue(CustomEditorSpec.parseAll(null).isEmpty())
    assertTrue(CustomEditorSpec.parseAll("{").isEmpty())
  }

  @Test
  fun `a tab's surface names its editor`() {
    assertEquals("editor:csv:3", CustomEditorSpec.surfaceOf("csv", 3))
  }
}
