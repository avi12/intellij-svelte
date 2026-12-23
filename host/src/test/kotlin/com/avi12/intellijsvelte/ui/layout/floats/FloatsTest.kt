package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Rectangle

class FloatsTest {
  private fun float(side: String) = """"float":"$side""""

  @Test
  fun `what follows a float goes beside it until it ends`() {
    val panel =
      laidOut(
        "",
        box(30, 25) to float("left"),
        box(10, 10) to "",
        box(10, 10) to "",
        box(10, 10) to "",
        box(10, 10) to ""
      )
    assertEquals(
      listOf(
        Rectangle(0, 0, 30, 25),
        Rectangle(30, 0, 70, 10),
        Rectangle(30, 10, 70, 10),
        Rectangle(30, 20, 70, 10),
        Rectangle(0, 30, 100, 10)
      ),
      panel.at(100, 100)
    )
  }

  @Test
  fun `floats of both sides stand beside each other and drop where they do not fit`() {
    val panel =
      laidOut(
        "",
        box(40, 20) to float("left"),
        box(40, 10) to float("right"),
        box(40, 10) to float("inline-start"),
        box(10, 10) to ""
      )
    assertEquals(
      listOf(Rectangle(0, 0, 40, 20), Rectangle(60, 0, 40, 10), Rectangle(40, 10, 40, 10), Rectangle(40, 0, 20, 10)),
      panel.at(100, 100)
    )
  }

  @Test
  fun `clear starts below, and a child too wide goes under the floats`() {
    val panel =
      laidOut(
        "",
        box(40, 20) to float("left"),
        box(10, 10) to """"clear":"left"""",
        box(50, 10) to float("right"),
        box(80, 10, Dimension(80, 10)) to ""
      )
    assertEquals(
      listOf(Rectangle(0, 0, 40, 20), Rectangle(0, 20, 100, 10), Rectangle(50, 30, 50, 10), Rectangle(0, 40, 100, 10)),
      panel.at(100, 100)
    )
  }

  @Test
  fun `the panel holds its floats`() {
    assertEquals(
      Dimension(60, 40),
      laidOut("", box(30, 40) to float("left"), box(30, 10) to "").panel.preferredSize
    )
  }

  @Test
  fun `a float keeps its margins and its width`() {
    val panel = laidOut("", box(30, 10) to float("left") + ""","marginRight":5,"width":50""", box(10, 10) to "")
    assertEquals(listOf(Rectangle(0, 0, 50, 10), Rectangle(55, 0, 45, 10)), panel.at(100, 50))
  }
}
