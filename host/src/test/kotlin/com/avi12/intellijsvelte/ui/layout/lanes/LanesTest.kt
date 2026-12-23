package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LanesTest {
  private val threeLanes = """"display":"grid-lanes","gridColumns":["1fr","1fr","1fr"]"""

  private fun starts(
    panel: String,
    vararg heights: Int
  ) = laidOut(panel, *heights.map { box(10, it) to "" }.toTypedArray()).at(90, 200).map { it.x / 30 to it.y }

  @Test
  fun `each child goes to the lane that is filled least`() {
    assertEquals(
      listOf(0 to 0, 1 to 0, 2 to 0, 1 to 25, 2 to 45),
      starts("""$threeLanes,"rowGap":5,"fitTolerance":0""", 60, 20, 40, 30, 10)
    )
  }

  @Test
  fun `lanes about as long as each other are filled in turn`() {
    assertEquals(0 to 18, starts(threeLanes, 18, 40, 10, 10)[3])
    assertEquals(2 to 10, starts("""$threeLanes,"fitTolerance":0""", 18, 40, 10, 10)[3])
    assertEquals(0 to 100, starts("""$threeLanes,"fitTolerance":"infinite"""", 100, 10, 10, 10)[3])
  }

  @Test
  fun `a child over two lanes starts below both, and a dense panel fills the hole beside it`() {
    val children =
      arrayOf(
        box(10, 40) to "",
        box(10, 10) to "",
        box(10, 10) to """"gridColumnStart":"1","gridColumnEnd":"span 2"""",
        box(10, 70) to """"gridColumnStart":"3"""",
        box(10, 20) to ""
      )

    fun placed(extra: String) =
      laidOut("""$threeLanes,"fitTolerance":0$extra""", *children).at(90, 200).drop(2).map { it.x to it.y }
    assertEquals(listOf(0 to 40, 60 to 0, 0 to 50), placed(""))
    assertEquals(listOf(0 to 40, 60 to 0, 30 to 10), placed(""","gridAutoFlow":"row dense""""))
  }

  @Test
  fun `lanes that are rows are filled along the panel`() {
    val children = listOf(50, 10, 10).map { box(it, 10) to "" }
    val style = """"display":"grid-lanes","gridRows":["20px","20px"],"fitTolerance":0"""
    val rows = laidOut(style, *children.toTypedArray())
    assertEquals(listOf(0 to 0, 0 to 20, 10 to 20), rows.at(200, 40).map { it.x to it.y })
  }
}
