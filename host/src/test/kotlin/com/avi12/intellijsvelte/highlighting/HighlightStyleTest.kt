package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Font

class HighlightStyleTest {
  private val entry =
    JsonReader(
      """{"provider":"tasks","displayName":"Todo","styles":[
        {"name":"done","key":"todo.tasks.done.DEFAULT_LINE_COMMENT","displayName":"Done",
         "inheritsFrom":"DEFAULT_LINE_COMMENT","foreground":"#808080","fontStyle":"bold italic"},
        {"name":"open","key":"todo.tasks.open"},{"name":"","key":"x"},{"key":"y"}]}"""
    ).readDocument()

  private val styles = HighlightStyle.parseAll(entry)

  @Test
  fun `reads each style with its look and drops one without a name or key`() {
    val done =
      HighlightStyle(
        "done",
        "todo.tasks.done.DEFAULT_LINE_COMMENT",
        "Done",
        "DEFAULT_LINE_COMMENT",
        "#808080",
        null,
        StyleFont.BOLD_ITALIC
      )
    assertEquals(listOf(done, HighlightStyle("open", "todo.tasks.open", "open", null, null, null, null)), styles)
    assertEquals(Font.BOLD or Font.ITALIC, styles.first().font?.fontType)
    assertTrue(styles.first().hasOwnLook)
    assertFalse(styles.last().hasOwnLook)
  }

  @Test
  fun `keeps the stretches inside the text in a declared style`() {
    val answer =
      JsonReader(
        """[{"start":0,"end":4,"style":"done"},{"start":2,"end":2,"style":"open"},{"start":5,"end":11,"style":"open"},
          {"start":1,"end":3,"style":"unknown"},{"start":6,"end":10,"style":"open"}]"""
      ).readDocument()
    assertEquals(
      listOf(Highlight(0, 4, styles.first()), Highlight(6, 10, styles.last())),
      parseHighlights(answer, styles, 10)
    )
  }

  @Test
  fun `the page is titled by the plugin and shows each style in its own tag`() {
    assertEquals("Todo", HighlightingPage.title(listOf(entry)))
    assertEquals("intellij-svelte", HighlightingPage.title(emptyList()))
    assertEquals("<style0>Done</style0>\n<style1>open</style1>", HighlightingPage.demoText(styles))
  }
}
