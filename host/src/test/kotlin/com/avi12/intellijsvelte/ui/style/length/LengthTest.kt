package com.avi12.intellijsvelte.ui.style.length

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

internal class LengthTest {
  private fun on(
    text: String,
    whole: Double? = 200.0,
    pixel: Double = 1.0
  ) = Length.of(JsonString(text))?.on(LengthBasis(whole, pixel))

  @Test
  fun `a number is CSS pixels and a share waits for its box`() {
    assertEquals(24.0, Length.of(JsonNumber(12.0))?.on(LengthBasis(pixel = 2.0)))
    assertEquals(100.0, on("50%"))
    assertNull(on("50%", whole = null))
    assertEquals(80.0, on("calc(50% + -10px)", pixel = 2.0))
    assertNull(Length.of(JsonNull))
    assertNull(on("red"))
  }

  @Test
  fun `functions are worked out against the box`() {
    assertEquals(120.0, on("min(100%, 120px)"))
    assertEquals(90.0, on("max(10px, min(50%, 90px))"))
    assertEquals(41.0, on("calc(2 * min(100%, 20px) + 1 * 1px)"))
    assertEquals(110.0, on("ceil(calc(50% + 1px), 10px)"))
    assertEquals(100.0, on("floor(calc(50% + 1px), 10px)"))
    assertEquals(100.0, on("round(calc(50% + 4px), 10px)"))
    assertEquals(20.0, on("mod(100%, 90px)"))
    assertEquals(10.0, on("calc(1 * mul(sign(calc(50% + -10px)), 10px))"))
    assertEquals(50.0, on("abs(calc(25% + -100px))"))
  }

  @Test
  fun `a function of the layout is asked, and one with no answer gives nothing`() {
    val basis = LengthBasis(call = { call -> 30.0.takeIf { call == CssCall("anchor", "--tip bottom") } })
    assertEquals(34.0, Length.read("calc(1 * anchor(--tip bottom) + 1 * 4px)")?.on(basis))
    assertNull(Length.read("anchor(--other top)")?.on(basis))
  }

  @Test
  fun `a step of nothing gives nothing rather than an endless length`() {
    assertNull(on("round(50%, 0px)"))
  }
}
