package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private const val WHOLE = 200.0
private const val ANCHOR_BOTTOM = 80.0

/** A grid that opens and an element that goes to its anchor move on the way, as in a browser. */
class PlacementBlendTest {
  private fun half(
    key: String,
    from: JsonValue,
    to: JsonValue
  ) = JsonBlend.blend(key, from, to, Mix(0.5))

  @Test
  fun `tracks grow from nothing to a share of the room`() {
    val closed = JsonArray(listOf(JsonString("0fr")))
    val open = JsonArray(listOf(JsonString("1fr")))
    assertEquals(JsonArray(listOf(JsonString("0.5fr"))), half(StyleKey.GRID_ROWS, closed, open))
  }

  @Test
  fun `an offset moves to the side of an anchor`() {
    val to = JsonString("calc(1 * anchor(--a bottom) + 1 * 10px)")
    val between = half(StyleKey.TOP, JsonNumber(10.0), to)
    val basis = LengthBasis(WHOLE, 1.0) { ANCHOR_BOTTOM }
    assertEquals(50.0, Length.of(between ?: to)?.on(basis))
  }
}
