package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.widgets.collection.CellKeys
import com.avi12.intellijsvelte.ui.widgets.collection.table.TableColumn
import com.avi12.intellijsvelte.ui.widgets.collection.table.TableSpec
import com.avi12.intellijsvelte.ui.widgets.collection.tree.TreeSpec
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CollectionSpecTest {
  private fun json(text: String) = JsonReader(text).readDocument()

  @Test
  fun `a tree reads its nodes with labels, expansion and children`() {
    val nodes =
      TreeSpec.parse(
        json(
          """[{"id":"a","label":"Alpha","isExpanded":true,"children":[{"id":"a1"}]},{"label":"no id"},{"id":"b"}]"""
        )
      )
    assertEquals(listOf("a", "b"), nodes.map { it.id })
    assertEquals("Alpha", nodes[0].label)
    assertEquals(true, nodes[0].isExpanded)
    assertEquals("a1", nodes[0].children.single().label)
    assertEquals(false, nodes[1].isExpanded)
  }

  @Test
  fun `a node lists itself before what is below it`() {
    val nodes = TreeSpec.parse(json("""[{"id":"a","children":[{"id":"b","children":[{"id":"c"}]},{"id":"d"}]}]"""))
    assertEquals(
      listOf("a", "b", "c", "d"),
      nodes
        .single()
        .descendants()
        .map { it.id }
        .toList()
    )
  }

  @Test
  fun `a table reads its columns and the text of its cells`() {
    val columns = TableSpec.columns(json("""[{"id":"n","title":"Name","width":120},{"id":"s","title":"Size"}]"""))
    assertEquals(listOf(TableColumn("Name", 120), TableColumn("Size", null)), columns)
    assertEquals(listOf(listOf("a", "1"), listOf("b")), TableSpec.values(json("""[["a","1"],["b"]]""")))
  }

  @Test
  fun `cells are keyed by index, or by row and column`() {
    assertEquals("3", CellKeys.item(3))
    assertEquals("2:5", CellKeys.table(2, 5))
  }
}
