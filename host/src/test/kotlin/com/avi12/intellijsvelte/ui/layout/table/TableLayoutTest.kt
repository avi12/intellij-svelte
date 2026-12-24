package com.avi12.intellijsvelte.ui.layout.table

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JPanel
import javax.swing.SwingUtilities

class TableLayoutTest {
  private fun box(
    display: String,
    more: String = "",
    vararg children: Pair<JPanel, String>
  ): Pair<JPanel, String> {
    val layout = FlexLayout()
    val panel = JPanel(layout)
    val style = """{"display":"$display"$more}"""
    layout.panel = Style.parse(JsonReader(style).readDocument())
    for ((child, json) in children) {
      panel.add(child)
      layout.setStyle(child, Style.parse(JsonReader(json).readDocument()))
    }
    return panel to style
  }

  private fun content(
    width: Int,
    height: Int
  ): JPanel =
    JPanel().apply {
      preferredSize = Dimension(width, height)
      minimumSize = Dimension(width / 2, height)
    }

  private fun cell(
    width: Int,
    height: Int,
    more: String = ""
  ) = box("table-cell", more, content(width, height) to "{}")

  private fun JPanel.laidOut(
    width: Int,
    height: Int
  ): JPanel {
    fun settle(panel: JPanel) {
      panel.doLayout()
      panel.components
        .filterIsInstance<JPanel>()
        .filter { it.layout is FlexLayout }
        .forEach(::settle)
    }
    setSize(width, height)
    settle(this)
    return this
  }

  private fun Pair<JPanel, String>.placeIn(root: JPanel) =
    Rectangle(SwingUtilities.convertPoint(first, Point(), root), first.size)

  @Test
  fun `the cells of every row share the columns`() {
    val cells = listOf(cell(20, 10), cell(40, 10), cell(30, 15), cell(10, 10))
    val rows = cells.chunked(2).map { box("table-row", "", *it.toTypedArray()) }
    val body = box("table-row-group", "", rows[1])
    val spacing = ""","borderSpacingX":4,"borderSpacingY":2"""
    val table = box("table", spacing, rows[0], body).first
    assertEquals(Dimension(4 + 30 + 4 + 40 + 4, 2 + 10 + 2 + 15 + 2), table.preferredSize)
    table.laidOut(82, 31)
    val expected =
      listOf(Rectangle(4, 2, 30, 10), Rectangle(38, 2, 40, 10), Rectangle(4, 14, 30, 15), Rectangle(38, 14, 40, 15))
    assertEquals(expected, cells.map { it.placeIn(table) })
    assertEquals(Rectangle(0, 14, 82, 15), body.placeIn(table))
  }

  @Test
  fun `a table is as wide as its cells and a wider one shares the rest`() {
    val cells = listOf(cell(20, 10), cell(40, 10))
    val table = box("table", "", box("table-row", "", *cells.toTypedArray()))
    val around = box("block", "", table).first
    around.laidOut(200, 50)
    assertEquals(60, table.first.width)
    table.first.laidOut(120, 10)
    assertEquals(listOf(40, 80), cells.map { it.first.width })
    table.first.laidOut(45, 10)
    assertEquals(listOf(15, 30), cells.map { it.first.width })
  }

  @Test
  fun `a fixed table takes its columns from the first row`() {
    val first = listOf(cell(5, 10, ""","width":30"""), cell(5, 10))
    val second = listOf(cell(90, 10), cell(90, 10))
    val rows = listOf(first, second).map { box("table-row", "", *it.toTypedArray()) }
    box("table", ""","tableLayout":"fixed"""", *rows.toTypedArray()).first.laidOut(100, 20)
    assertEquals(listOf(30, 70), second.map { it.first.width })
  }

  @Test
  fun `headers stand first, footers last, and a caption on its side`() {
    val parts = listOf("table-footer-group", "table-row-group", "table-header-group")
    val groups = parts.map { box(it, "", box("table-row", "", cell(20, 10))) }
    val caption = content(10, 7) to """{"display":"table-caption","captionSide":"bottom"}"""
    val table = box("table", "", *groups.toTypedArray(), caption).first.laidOut(20, 37)
    assertEquals(listOf(20, 10, 0, 30), (groups + caption).map { it.placeIn(table).y })
  }

  @Test
  fun `cells with one border between them lie over each other by it`() {
    val border = ""","borderWidth":2,"borderStyle":"solid","borderCollapse":"collapse""""
    val cells = List(2) { cell(20, 10, border) }
    val table =
      box(
        "table",
        ""","borderCollapse":"collapse","borderSpacingX":9""",
        box("table-row", border, *cells.toTypedArray())
      )
    table.first.laidOut(38, 10)
    assertEquals(
      listOf(0 to 20, 18 to 20),
      cells.map {
        it.placeIn(table.first).let { place ->
          place.x to place.width
        }
      }
    )
  }

  @Test
  fun `a column says a width, a collapsed row is gone and a loose cell gets a row`() {
    val column = box("table-column", ""","width":50""")
    val gone = box("table-row", ""","visibility":"collapse"""", cell(90, 90))
    val loose = List(2) { cell(20, 10) }
    val table = box("table", "", column, gone, *loose.toTypedArray()).first
    assertEquals(Dimension(70, 10), table.preferredSize)
    table.laidOut(70, 10)
    assertEquals(listOf(0 to 50, 50 to 20), loose.map { it.placeIn(table).let { place -> place.x to place.width } })
  }

  @Test
  fun `a cell puts its content where vertical-align says`() {
    val small = cell(10, 10, ""","verticalAlign":"middle"""")
    box("table", "", box("table-row", "", small, cell(10, 30))).first.laidOut(20, 30)
    assertEquals(10, small.first.getComponent(0).y)
  }
}
