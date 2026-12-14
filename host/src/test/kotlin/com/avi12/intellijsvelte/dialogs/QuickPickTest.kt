package com.avi12.intellijsvelte.dialogs

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class QuickPickTest {
  private fun pick(json: String) = QuickPick.from(JsonReader(json).readDocument())

  @Test
  fun `the filter matches the label, and the description and detail only when asked`() {
    val items = """[{"label":"main","description":"origin","detail":"3 days ago"}]"""
    val plain = pick("""{"items":$items}""")
    val wide = pick("""{"items":$items,"canMatchDescription":true,"canMatchDetail":true}""")
    assertEquals("main", plain.filterTextOf(plain.rows.single()))
    assertEquals("main origin 3 days ago", wide.filterTextOf(wide.rows.single()))
  }

  @Test
  fun `rows keep the index the app answers with, and what starts picked`() {
    val many = pick("""{"items":[{"label":"a"},{"label":"b","isPicked":true}],"canPickMany":true}""")
    assertEquals(listOf(0, 1), many.rows.map { it.index })
    assertEquals(listOf("b"), many.rows.filter { it.isPicked }.map { it.label })
    assertEquals(true, many.canPickMany)
  }
}
