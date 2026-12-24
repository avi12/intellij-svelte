package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Rectangle
import java.awt.geom.Ellipse2D

class FloatShapeTest {
  // Five rows of ten pixels beside a float, and where each starts and ends
  private fun rows(
    float: String,
    vararg rest: String
  ): List<Pair<Int, Int>> {
    val panel = laidOut("", box(40, 40) to float, *Array(5) { box(10, 10) to rest.joinToString(",") })
    return panel.at(100, 100).drop(1).map { it.x to it.x + it.width }
  }

  @Test
  fun `children follow a triangle`() {
    val points = """[{"x":"0%","y":"0%"},{"x":"100%","y":"100%"},{"x":"0%","y":"100%"}]"""
    val triangle = """{"shape":{"kind":"polygon","points":$points}}"""
    assertEquals(
      listOf(10 to 100, 20 to 100, 30 to 100, 40 to 100, 0 to 100),
      rows(""""float":"left","shapeOutside":$triangle""")
    )
    assertEquals(
      listOf(0 to 60, 0 to 60, 0 to 60, 0 to 60, 0 to 100),
      rows(""""float":"right","shapeOutside":$triangle""")
    )
  }

  @Test
  fun `the margin of the outline is held within the margin of the float`() {
    val half = """{"box":"border-box","shape":{"kind":"inset","right":"50%"}}"""
    val near = """"float":"left","marginRight":10,"shapeOutside":$half"""
    assertEquals(20 to 100, rows(near).first())
    assertEquals(25 to 100, rows("$near,\"shapeMargin\":5").first())
    assertEquals(50 to 100, rows("$near,\"shapeMargin\":\"80%\"").first())
  }

  @Test
  fun `a picture covers what is opaque enough of it`() {
    val stops = """[{"color":-16777216,"position":"0%"},{"color":0,"position":"100%"}]"""
    val fade = """{"kind":"linear","angle":90,"stops":$stops}"""
    val style = """"float":"left","shapeOutside":{"image":$fade}"""
    val half = rows("$style,\"shapeImageThreshold\":0.5").first().first
    assertEquals(true, half in 18..22)
    assertEquals(true, rows(style).first().first > 36)
  }

  @Test
  fun `floats keep clear of each other's boxes`() {
    val none = """"shapeOutside":{"shape":{"kind":"inset","left":"50%","right":"50%"}}"""
    val panel =
      laidOut(
        "",
        box(40, 20) to """"float":"left",$none""",
        box(20, 20) to """"float":"left"""",
        box(10, 10) to ""
      )
    assertEquals(Rectangle(40, 0, 20, 20), panel.at(100, 100)[1])
  }

  @Test
  fun `a disk leaves room at its corners`() {
    val outline = FloatOutline.of(Ellipse2D.Double(0.0, 0.0, 40.0, 40.0), Rectangle(40, 40))
    val top = outline.reachBetween(0, 1)
    val middle = outline.reachBetween(19, 2)
    assertEquals(40.0, middle?.right ?: 0.0, 0.1)
    assertEquals(26.2, top?.right ?: 0.0, 0.3)
  }
}
