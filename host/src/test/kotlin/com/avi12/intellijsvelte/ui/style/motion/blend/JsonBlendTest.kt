package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import kotlin.math.cos

class JsonBlendTest {
  private fun json(text: String): JsonValue = JsonReader(text).readDocument()

  private fun half(
    key: String,
    from: String,
    to: String,
    share: Double = 0.5,
  ): JsonValue? = JsonBlend.blend(key, json(from), json(to), Mix(share))

  private fun assertHalf(
    expected: String,
    key: String,
    from: String,
    to: String,
  ) = assertEquals(json(expected), half(key, from, to), "$key: $from to $to")

  @Test
  fun `numbers stay what their property allows when a curve overshoots`() {
    assertEquals(json("0"), half("width", "10", "0", 1.5))
    assertEquals(json("-15"), half("marginLeft", "0", "-10", 1.5))
    assertEquals(json("1"), half("opacity", "0", "1", 1.5))
    assertEquals(json("3"), half("zIndex", "1", "4", 0.6))
  }

  @Test
  fun `lengths of any form blend with each other`() {
    assertHalf("\"75%\"", "width", "\"50%\"", "\"100%\"")
    assertHalf("\"calc(25% + 10px)\"", "width", "20", "\"50%\"")
    assertHalf("\"calc(25% + 5px)\"", "width", "0", "\"calc(50% + 10px)\"")
    assertHalf("\"calc(0.5 * min(50%, 20px) + 0.5 * 10px)\"", "width", "\"min(50%, 20px)\"", "10")
    assertHalf(
      """{"amount":0.25,"isShare":true}""",
      "x",
      """{"amount":0,"isShare":false}""",
      """{"amount":0.5,"isShare":true}""",
    )
    assertHalf("\"calc(25% + 5px)\"", "x", """{"amount":10,"isShare":false}""", """{"amount":0.5,"isShare":true}""")
  }

  @Test
  fun `numbers with a unit blend with their own kind alone`() {
    assertHalf("""["2fr","75%"]""", "gridColumns", """["1fr","50%"]""", """["3fr","100%"]""")
    assertNull(half("gridColumns", """["1fr"]""", """["auto"]"""))
    assertNull(half("gridColumns", """["1fr"]""", """["1fr","1fr"]"""))
    assertNull(half("display", "\"flex\"", "\"grid\""))
  }

  @Test
  fun `colors are weighed by how much of them there is`() {
    assertHalf("\"#80007f\"", "color", "\"#ff0000\"", "\"#0000ff\"".replace("ff\"", "fe\""))
    assertHalf("\"#ff000080\"", "backgroundColor", "\"#0000ff00\"", "\"#ff0000\"")
    val oklab = JsonBlend.blend("color", json("\"#ff0000\""), json("\"#0000ff\""), Mix(0.5, isOklab = true))
    assertEquals(json("\"#8c53a2\""), oklab)
  }

  @Test
  fun `a list of layers repeats, and any other is filled with what does nothing`() {
    val left = """{"x":{"amount":0,"isShare":true},"y":{"amount":0,"isShare":true}}"""
    val right = """{"x":{"amount":1,"isShare":true},"y":{"amount":0,"isShare":true}}"""
    val middle = """{"x":{"amount":0.5,"isShare":true},"y":{"amount":0,"isShare":true}}"""
    assertHalf("[$middle,$left]", "backgroundPosition", "[$left]", "[$right,$left]")
    assertHalf(
      """[{"kind":"blur","radius":4},{"kind":"brightness","amount":1.5}]""",
      "filter",
      """[{"kind":"blur","radius":8}]""",
      """[{"kind":"blur","radius":0},{"kind":"brightness","amount":2}]""",
    )
    assertNull(half("filter", """[{"kind":"blur","radius":8}]""", """[{"kind":"sepia","amount":1}]"""))
  }

  @Test
  fun `a gradient moves with its angle and its stops, and one picture is not another`() {
    assertHalf(
      """[{"kind":"linear","angle":45,"stops":[{"color":"#7f0000"}]}]""",
      "backgroundImage",
      """[{"kind":"linear","angle":0,"stops":[{"color":"#000000"}]}]""",
      """[{"kind":"linear","angle":90,"stops":[{"color":"#fe0000"}]}]""",
    )
    assertNull(half("backgroundImage", """[{"kind":"url","uri":"a"}]""", """[{"kind":"url","uri":"b"}]"""))
  }

  @Test
  fun `transforms of other kinds meet as one matrix`() {
    val turned = half("transform", """[{"kind":"rotate","degrees":90}]""", """[{"kind":"scale","x":3,"y":3}]""")
    val matrix = TransformStep.of((turned as JsonArray).items.single()) as TransformStep.Matrix
    val side = 2 * cos(Math.toRadians(45.0))
    assertEquals(
      listOf(side, side, -side, side, 0.0, 0.0).map {
        "%.3f".format(it)
      },
      matrix.values.map { "%.3f".format(it) },
    )
  }

  @Test
  fun `a transform with a share of the box in it has no matrix`() {
    val share = """[{"kind":"translate","x":{"amount":1,"isShare":true},"y":{"amount":0,"isShare":false}}]"""
    assertNull(half("transform", share, """[{"kind":"rotate","degrees":90}]"""))
  }

  @Test
  fun `a keyframe's value is added to the style's`() {
    fun added(
      composition: Composition,
      key: String,
      base: String,
      value: String,
    ) = composition.compose(key, json(base), json(value))
    assertEquals(json("30"), added(Composition.ADD, "width", "10", "20"))
    assertEquals(json("\"calc(50% + 10px)\""), added(Composition.ADD, "width", "10", "\"50%\""))
    assertEquals(json("20"), added(Composition.REPLACE, "width", "10", "20"))
    val scale = """[{"kind":"scale","x":2,"y":2}]"""
    assertEquals(
      json("""[{"kind":"scale","x":2,"y":2},{"kind":"scale","x":2,"y":2}]"""),
      added(Composition.ADD, "transform", scale, scale),
    )
    assertEquals(json("""[{"kind":"scale","x":3,"y":3}]"""), added(Composition.ACCUMULATE, "transform", scale, scale))
  }

  @Test
  fun `a value of nothing is at rest where CSS starts`() {
    fun share(
      key: String,
      to: String,
    ) = Movement(key, JsonNull, json(to), isOklab = false, Resting()).value(0.25)
    assertEquals(json("0.75"), share("opacity", "0"))
    assertEquals(json("5"), share("borderRadius", "20"))
    assertEquals(json("\"#ff000040\""), share("backgroundColor", "\"#ff0000\""))
    assertEquals(JsonNull, share("width", "20"))
  }
}
