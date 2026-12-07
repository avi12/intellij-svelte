package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private const val TESTS =
  """{"label":"Tests","badge":"2","children":[{"path":"C:\\p\\a.test.ts"},""" +
    """{"label":"Slow","children":[{"path":"C:/p/b.ts"}]}]}"""
private const val CHILDREN = """[$TESTS,{"label":"Docs","path":"C:/p/README.md"},{"label":"Tests"},{}]"""

class TreeItemTest {
  private val items = TreeItem.parseAll(JsonReader(CHILDREN).readDocument())

  @Test
  fun `nodes are read with their children, a label once and an empty one not at all`() {
    assertEquals(listOf("Tests", "Docs"), items.map { it.label })
    assertEquals(TreeBadge("2", null), items.first().badge)
    val file =
      items
        .first()
        .children
        .first()
    assertEquals("C:/p/a.test.ts", file.path)
  }

  @Test
  fun `files inside a group move there, and a link of its own moves nothing`() {
    assertEquals(setOf("C:/p/a.test.ts", "C:/p/b.ts"), movedPaths(items))
  }

  @Test
  fun `a chain of labels leads to its node`() {
    val slow = items.at(listOf("Tests", "Slow"))
    assertEquals("C:/p/b.ts", slow?.children?.single()?.path)
    assertNull(items.at(listOf("Tests", "Gone")))
  }
}
