package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.SnapEdge
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class SnapPlannerTest {
  private val port = SnapPort(extent = 100, maximum = 400)
  private val pages = (0 until 5).map { SnapSpan(it * 100, (it + 1) * 100, SnapEdge.START) }

  private fun rest(
    to: Int,
    spans: List<SnapSpan> = pages,
    from: Int = 0,
    isMandatory: Boolean = true
  ) = SnapPlanner.rest(from, to, spans, port, isMandatory)

  @Test
  fun `scrolling comes to rest at the nearest element`() {
    assertEquals(100, rest(130))
    assertEquals(200, rest(170))
    assertNull(rest(200), "it is there already")
    assertNull(rest(130, emptyList()))
  }

  @Test
  fun `proximity snaps only when an element is near`() {
    val far = listOf(SnapSpan(200, 240, SnapEdge.START))
    assertNull(rest(100, far, isMandatory = false))
    assertEquals(200, rest(180, far, isMandatory = false))
    assertEquals(200, rest(100, far))
  }

  @Test
  fun `each edge rests at that edge of the port, inside its padding`() {
    val padded = SnapPort(extent = 100, maximum = 400, before = 10, after = 20)

    fun at(edge: SnapEdge) = padded.positionOf(SnapSpan(150, 190, edge))
    assertEquals(140, at(SnapEdge.START))
    assertEquals(110, at(SnapEdge.END))
    assertEquals(125, at(SnapEdge.CENTER))
  }

  @Test
  fun `an element that always stops is not passed, in either direction`() {
    val stops = listOf(100, 200, 300).map { SnapSpan(it, it + 100, SnapEdge.START, isStopping = true) }
    assertEquals(100, rest(290, stops))
    assertEquals(200, rest(20, stops, from = 300))
    assertNull(rest(100, stops))
  }

  @Test
  fun `an element larger than the port is read freely`() {
    val long = listOf(SnapSpan(0, 400, SnapEdge.START))
    assertNull(rest(150, long))
  }

  @Test
  fun `the least scrolling shows an element, its start when it does not fit`() {
    fun nearest(
      value: Int,
      start: Int,
      end: Int
    ) = port.nearest(value, SnapSpan(start, end, SnapEdge.START))
    assertEquals(50, nearest(50, 60, 90), "it shows already")
    assertEquals(80, nearest(0, 150, 180))
    assertEquals(20, nearest(200, 20, 60))
    assertEquals(150, nearest(0, 150, 380))
  }

  @Test
  fun `a glide slows down to its goal`() {
    assertEquals(0, ScrollGlide.placeAt(0, 100, 0.0))
    assertEquals(100, ScrollGlide.placeAt(0, 100, 1000.0))
    val half = ScrollGlide.placeAt(0, 100, 125.0)
    assertEquals(true, half in 51..99, "$half")
  }
}
