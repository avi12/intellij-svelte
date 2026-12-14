package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class DiagnosticTest {
  private fun parse(json: String) = Diagnostic.parseAll(JsonReader(json).readDocument(), AskedDocument(PATH, 10))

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
        {"title":"reversed","edits":[{"path":"/b.txt","start":3,"end":1,"text":""}]},
        {"title":"ok","edits":[{"start":0,"end":0,"text":"x"}]}]}]"""
    assertEquals(listOf("ok"), parse(json).single().fixes.map { it.title })
  }

  @Test
  fun `a tagged problem takes deprecated over unused, and its related places default to the asked file`() {
    val json =
      """[{"start":0,"end":1,"message":"m","tags":["unused","deprecated"],"related":[
        {"start":2,"end":3,"message":"first"},{"path":"/b.txt","start":40,"end":41,"message":"there"},
        {"start":9,"end":99,"message":"outside"},{"start":0,"end":1,"message":""}]}]"""
    val found = parse(json).single()
    assertEquals(DiagnosticTag.DEPRECATED, found.tag)
    assertEquals(
      listOf(RelatedLocation(PATH, 2, 3, "first"), RelatedLocation("/b.txt", 40, 41, "there")),
      found.related
    )
  }

  @Test
  fun `a fix groups its edits by file, the asked file's own by its path too, and reads its selection and command`() {
    val json =
      """[{"start":0,"end":1,"message":"m","fixes":[{"title":"t","commandId":"7","selection":{"start":4},"edits":[
        {"start":0,"end":0,"text":"a"},{"path":"/a.txt","start":1,"end":1,"text":"b"},
        {"path":"/b.txt","start":50,"end":52,"text":"c"}]}]}]"""
    val expected =
      DiagnosticFix(
        "t",
        listOf(TextEdit(0, 0, "a"), TextEdit(1, 1, "b")),
        otherFiles = listOf(FileEdits("/b.txt", listOf(TextEdit(50, 52, "c")))),
        selection = FixSelection(4, 4),
        commandId = "7"
      )
    assertEquals(listOf(expected), parse(json).single().fixes)
    assertTrue(expected.isMultiFile)
  }

  @Test
  fun `a fix with only a command is kept, one with a reversed selection loses the selection`() {
    val json =
      """[{"start":0,"end":1,"message":"m",
        "fixes":[{"title":"run","commandId":"1","selection":{"start":5,"end":2}}]}]"""
    assertEquals(listOf(DiagnosticFix("run", emptyList(), commandId = "1")), parse(json).single().fixes)
  }

  private companion object {
    const val PATH = "/a.txt"
  }
}
