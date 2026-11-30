package com.avi12.intellijsvelte.progress

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class ProgressReportTest {
  private fun report(text: String): ProgressReport = ProgressReport.from(JsonReader(text).readDocument())

  @Test
  fun `a report carries what was sent and nothing else`() {
    assertEquals(ProgressReport(0.5, "Indexing"), report("""{"progressId":1,"value":0.5,"message":"Indexing"}"""))
    assertEquals(ProgressReport(), report("""{"progressId":1}"""))
  }

  @Test
  fun `a value outside the range is held to the nearest end`() {
    assertEquals(1.0, report("""{"value":3}""").fraction)
    assertEquals(0.0, report("""{"value":-1}""").fraction)
  }

  @Test
  fun `a later report keeps the parts it leaves out`() {
    val first = ProgressReport(0.25, "one")
    assertEquals(ProgressReport(0.25, "two"), first.mergedWith(ProgressReport(message = "two")))
    assertEquals(ProgressReport(0.75, "one"), first.mergedWith(ProgressReport(fraction = 0.75)))
  }

  @Test
  fun `a place is named by its wire spelling and falls back to the status bar`() {
    assertEquals(ProgressPlace.MODAL, ProgressPlace.from("modal"))
    assertEquals(ProgressPlace.STATUS_BAR, ProgressPlace.from("statusBar"))
    assertEquals(ProgressPlace.STATUS_BAR, ProgressPlace.from(null))
    assertNull(ProgressPlace.entries.firstOrNull { it.wire == "toolWindow" })
  }
}
