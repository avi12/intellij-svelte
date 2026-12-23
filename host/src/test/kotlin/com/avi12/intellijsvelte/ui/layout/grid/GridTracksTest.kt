package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.boxes
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension

class GridTracksTest {
  private fun widths(
    columns: String,
    width: Int,
    count: Int,
    extra: String = ""
  ): List<Int> {
    val grid = laidOut(""""display":"grid","gridColumns":$columns$extra""", *boxes(count))
    return grid.at(width, 100).map { it.width }
  }

  @Test
  fun `lengths, percentages and fr share the width`() {
    assertEquals(listOf(50, 100, 50, 200), widths("""["50px","25%","1fr","calc(50% + 0px)"]""", 400, 4))
    assertEquals(listOf(100, 200), widths("""["1fr","2fr"]""", 300, 2))
    assertEquals(listOf(145, 145), widths("""["1fr","1fr"]""", 300, 2, ""","columnGap":10"""))
  }

  @Test
  fun `content sizes follow what is in the column`() {
    val shrinking = box(80, 10, Dimension(30, 10))
    val grid =
      laidOut(
        """"display":"grid","gridColumns":["min-content","max-content","fit-content(50px)","1fr"]""",
        shrinking to "",
        box(80, 10, Dimension(30, 10)) to "",
        box(80, 10, Dimension(30, 10)) to "",
        box(5, 10) to ""
      )
    assertEquals(listOf(30, 80, 50, 140), grid.at(300, 50).map { it.width })
  }

  @Test
  fun `automatic columns shrink to their content's minimum and stretch over what is left`() {
    val grid =
      laidOut(
        """"display":"grid","gridColumns":["auto","auto"]""",
        box(80, 10, Dimension(30, 10)) to "",
        box(40, 10, Dimension(40, 10)) to ""
      )
    assertEquals(listOf(60, 40), grid.at(100, 50).map { it.width })
    assertEquals(listOf(120, 80), grid.at(200, 50).map { it.width })
  }

  @Test
  fun `a track with a range stays in it`() {
    assertEquals(listOf(100, 100), widths("""["minmax(100px, 1fr)","minmax(100px, 1fr)"]""", 150, 2))
    assertEquals(listOf(200, 300), widths("""["minmax(50px, 200px)","1fr"]""", 500, 2))
  }

  @Test
  fun `an automatic repeat makes as many columns as fit`() {
    val grid =
      laidOut(""""display":"grid","gridColumns":["repeat(auto-fill, minmax(100px, 1fr))"],"columnGap":10""", *boxes(2))
    assertEquals(listOf(0, 120), grid.at(350, 50).map { it.x })
    assertEquals(listOf(110, 110), grid.at(350, 50).map { it.width })
    assertEquals(listOf(0, 0), grid.at(200, 50).map { it.x })
  }

  @Test
  fun `auto-fit closes the columns nothing is in`() {
    val grid =
      laidOut(""""display":"grid","gridColumns":["repeat(auto-fit, minmax(50px, 1fr))"],"columnGap":10""", *boxes(2))
    assertEquals(listOf(145, 145), grid.at(300, 50).map { it.width })
  }

  @Test
  fun `a child over several columns widens them together`() {
    val grid =
      laidOut(
        """"display":"grid","gridColumns":["auto","auto","1fr"]""",
        box(100, 10) to """"gridColumnStart":"1","gridColumnEnd":"3"""",
        box(20, 10) to "",
        box(20, 10) to ""
      )
    grid.at(300, 50)
    assertEquals(100, grid.panel.getComponent(0).width)
  }

  @Test
  fun `the panel asks for what its tracks hold`() {
    val grid =
      laidOut(
        """"display":"grid","gridColumns":["1fr","2fr"],"columnGap":10,"rowGap":5""",
        box(30, 10) to "",
        box(30, 20) to "",
        box(10, 15) to ""
      )
    assertEquals(Dimension(100, 40), grid.panel.preferredSize)
  }

  @Test
  fun `added tracks take the sizes of grid-auto-rows in turn`() {
    val grid = laidOut(""""display":"grid","gridRows":["10px"],"gridAutoRows":["20px","30px"]""", *boxes(4))
    assertEquals(listOf(10, 20, 30, 20), grid.at(50, 80).map { it.height })
  }
}
