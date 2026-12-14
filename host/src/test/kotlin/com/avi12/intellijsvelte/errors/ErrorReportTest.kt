package com.avi12.intellijsvelte.errors

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ErrorReportTest {
  @Test
  fun `a report travels with every field submit is given`() {
    val report = ErrorReport("boom", "at a()", "clicked Save", "1.2.3", "WebStorm 2026.3 (WS-263.1)")
    assertEquals(
      """{"message":"boom","stack":"at a()","comment":"clicked Save","pluginVersion":"1.2.3","ideVersion":"WebStorm 2026.3 (WS-263.1)"}""",
      JsonWriter.write(report.toRequest())
    )
  }

  @Test
  fun `the answer gives a link and a line, either may be missing`() {
    val answer = JsonReader("""{"url":"https://example.com/1","message":null}""").readDocument()
    assertEquals(SubmittedReport("https://example.com/1", null), SubmittedReport.of(answer))
  }

  @Test
  fun `settings fall back to nothing when the property is missing or broken`() {
    assertEquals(ReporterSettings("Send", null), ReporterSettings.parse("""{"title":"Send","privacyNotice":null}"""))
    assertEquals(ReporterSettings(null, null), ReporterSettings.parse(null))
    assertEquals(ReporterSettings(null, null), ReporterSettings.parse("{"))
  }
}
