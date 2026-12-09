package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.documents.TextEdits
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SuppressionTest {
  @Test
  fun `a comment silences the next line and its own, not the one after`() {
    val text = "// noinspection A, B\nfirst\nsecond"
    assertTrue(Suppression.isSuppressed(text, text.indexOf("first"), "B"))
    assertFalse(Suppression.isSuppressed(text, text.indexOf("second"), "B"))
    assertFalse(Suppression.isSuppressed(text, text.indexOf("first"), "C"))
  }

  @Test
  fun `a file comment silences every line and no line comment does`() {
    val text = "first\n<!-- noinspection-file A -->\nlast"
    assertTrue(Suppression.isSuppressed(text, 0, "A"))
    assertFalse(Suppression.isSuppressed(text, 0, "B"))
  }

  @Test
  fun `the inserted comment keeps the indentation and then suppresses`() {
    val text = "a\n  b"
    val edit = Suppression.insertion(text, 4, "A", "//" to "", false)
    assertEquals(TextEdit(2, 2, "  // noinspection A\n"), edit)
    val changed = TextEdits.applied(text, listOf(edit)).orEmpty()
    assertTrue(Suppression.isSuppressed(changed, changed.indexOf('b'), "A"))
  }

  @Test
  fun `edits outside the text have no preview`() {
    assertNull(TextEdits.applied("ab", listOf(TextEdit(0, 5, ""))))
  }

  @Test
  fun `a stored setting that no longer fits takes the default`() {
    val options =
      InspectionOption.parseAll(
        JsonReader("""[{"key":"max","value":80},{"key":"mode","value":"a","choices":["a","b"]}]""").readDocument()
      )
    val values = InspectionOption.valuesOf(options, mapOf("max" to "100", "mode" to "gone"))
    assertEquals("""{"max":100,"mode":"a"}""", JsonWriter.write(values))
  }
}
