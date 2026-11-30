package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class DiagnosticTest {
  private fun parse(json: String) = Diagnostic.parseAll(JsonReader(json).readDocument(), 10)

  @Test
  fun `reads a problem with its severity and its fixes`() {
    val json =
      """[{"start":1,"end":4,"message":"m","severity":"weakWarning",
        "fixes":[{"title":"t","edits":[{"start":1,"end":4,"text":"a\r\nb"}]}]}]"""
    val expected =
      Diagnostic(
        1,
        4,
        "m",
        DiagnosticSeverity.WEAK_WARNING,
        listOf(DiagnosticFix("t", listOf(TextEdit(1, 4, "a\nb"))))
      )
    assertEquals(listOf(expected), parse(json))
  }

  @Test
  fun `a problem with an unknown severity has none and one with no fixes has an empty list`() {
    assertEquals(
      listOf(Diagnostic(0, 0, "m", null, emptyList())),
      parse("""[{"start":0,"end":0,"message":"m","severity":"loud"}]""")
    )
  }

  @Test
  fun `a fix with the file scope is file wide, any other is on its problem`() {
    val json =
      """[{"start":0,"end":1,"message":"m","fixes":[
        {"title":"all","scope":"file","edits":[{"start":0,"end":0,"text":"x"}]},
        {"title":"one","scope":"range","edits":[{"start":0,"end":0,"text":"y"}]}]}]"""
    assertEquals(listOf(true, false), parse(json).single().fixes.map { it.isFileWide })
  }

  @Test
  fun `a problem outside the text or with no message is dropped`() {
    val json =
      """[{"start":5,"end":11,"message":"m"},{"start":4,"end":2,"message":"m"},{"start":0,"end":1,"message":""},
        {"start":0,"end":1},{"start":"0","end":1,"message":"m"}]"""
    assertEquals(emptyList<Diagnostic>(), parse(json))
    assertEquals(emptyList<Diagnostic>(), parse("""{"start":0}"""))
  }

  @Test
  fun `a fix with a malformed edit is dropped and the problem stays`() {
    val json =
      """[{"start":0,"end":1,"message":"m","fixes":[
        {"title":"out","edits":[{"start":0,"end":99,"text":""}]},
        {"title":"none","edits":[]},
        {"title":"ok","edits":[{"start":0,"end":0,"text":"x"}]}]}]"""
    assertEquals(listOf("ok"), parse(json).single().fixes.map { it.title })
  }
}
