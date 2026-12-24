package com.avi12.intellijsvelte.ui.layout.columns

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.boxes
import com.avi12.intellijsvelte.ui.layout.laidOut
import com.avi12.intellijsvelte.ui.style.columns.ColumnBreak
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Rectangle

class ColumnsTest {
  @Test
  fun `a count, a width or both decide the columns`() {
    assertEquals(ColumnGrid(3, 90, 15), ColumnGrid.of(300, 3, null, 15))
    assertEquals(ColumnGrid(2, 145, 10), ColumnGrid.of(300, null, 100, 10))
    assertEquals(ColumnGrid(2, 145, 10), ColumnGrid.of(300, 5, 100, 10))
    assertEquals(ColumnGrid(1, 50, 10), ColumnGrid.of(50, null, 100, 10))
  }

  @Test
  fun `children are balanced over the columns in order`() {
    val panel = laidOut(""""columnCount":2,"columnGap":10""", *boxes(5, height = 10))
    assertEquals(
      listOf(0 to 0, 0 to 10, 0 to 20, 60 to 0, 60 to 10),
      panel.at(110, 100).map { it.x to it.y }
    )
    assertEquals(List(5) { 50 }, panel.at(110, 100).map { it.width })
    assertEquals(30, panel.panel.preferredSize.height)
  }

  @Test
  fun `columns that say nothing are one em apart`() {
    val panel = laidOut(""""columnCount":2""", *boxes(2))
    assertEquals(listOf(0, 56), panel.at(99, 50).map { it.x })
  }

  @Test
  fun `columns are filled in turn to the height of the panel`() {
    val panel = laidOut(""""columnCount":2,"columnGap":0,"columnFill":"auto"""", *boxes(3, height = 10))
    assertEquals(listOf(0 to 0, 0 to 10, 0 to 20), panel.at(100, 30).map { it.x to it.y })
  }

  @Test
  fun `columns of a height start new rows`() {
    val panel =
      laidOut(""""columnCount":2,"columnHeight":20,"columnGap":0,"rowGap":5""", *boxes(5, height = 10))
    assertEquals(
      listOf(0 to 0, 0 to 10, 50 to 0, 50 to 10, 0 to 25),
      panel.at(100, 200).map { it.x to it.y }
    )
  }

  @Test
  fun `a child across the columns parts them`() {
    val panel =
      laidOut(
        """"columnCount":2,"columnGap":0""",
        box(10, 10) to "",
        box(10, 10) to "",
        box(10, 6) to """"columnSpan":"all"""",
        box(10, 10) to ""
      )
    assertEquals(
      listOf(Rectangle(0, 0, 50, 10), Rectangle(50, 0, 50, 10), Rectangle(0, 10, 100, 6), Rectangle(0, 16, 50, 10)),
      panel.at(100, 100)
    )
  }

  @Test
  fun `the panel asks for its columns side by side`() {
    assertEquals(
      Dimension(70, 10),
      laidOut(""""columnCount":3,"columnGap":5""", *boxes(3)).panel.preferredSize
    )
  }

  @Test
  fun `a child starts a column, or stays with the one before it`() {
    fun placesOf(vararg styles: String): List<Pair<Int, Int>> {
      val children = styles.map { box(20, 10) to it }.toTypedArray()
      return laidOut(""""columnCount":2,"columnGap":0""", children = children).at(100, 100).map { it.x to it.y }
    }
    val forced = placesOf("", """"breakBefore":"column"""", "", "")
    assertEquals(listOf(0 to 0, 50 to 0, 50 to 10, 50 to 20), forced)
    assertEquals(listOf(0 to 0, 50 to 0, 50 to 10), placesOf(""""breakAfter":"column"""", "", ""))
    val kept = placesOf("", "", """"breakBefore":"avoid"""", "")
    assertEquals(listOf(0 to 0, 0 to 10, 0 to 20, 50 to 0), kept)
  }

  @Test
  fun `things that cannot be kept together still break`() {
    val avoided = List(3) { ColumnBreak.AVOIDED }
    assertEquals(listOf(0..1, 2..3), ColumnFill(List(4) { 10 }, avoided).upTo(20))
    val forced = ColumnFill(List(4) { 10 }, List(3) { ColumnBreak.FORCED })
    assertEquals(4, forced.upTo(forced.balancedHeight(2)).size)
  }
}
