package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.layout.LaidOut
import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import com.avi12.intellijsvelte.ui.text.StyledLabel
import com.avi12.intellijsvelte.ui.text.TextMeasures
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.Rectangle
import java.awt.image.BufferedImage

private const val WIDTH = 200
private const val HEIGHT = 300
private const val FLOAT = 60

@ExtendWith(OnUiThread::class)
class FlowingChildTest {
  private val words = List(40) { "word" }.joinToString(" ")
  private val wrapping = """"whiteSpace":"normal""""

  private fun label(text: String = words) = StyledLabel(text, "{$wrapping}").label

  private fun LaidOut.painted(): BufferedImage {
    at(WIDTH, HEIGHT)
    val image = BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB)
    val pen = image.createGraphics()
    pen.color = Color.WHITE
    pen.fillRect(0, 0, WIDTH, HEIGHT)
    val child = panel.components.last()
    pen.translate(child.x, child.y)
    child.paint(pen)
    pen.dispose()
    return image
  }

  // The first column with ink between two heights
  private fun BufferedImage.startOf(rows: IntRange) =
    (0 until width).first { column -> rows.any { getRGB(column, it) and 0xFF < 200 } }

  private fun BufferedImage.endOf(rows: IntRange) =
    (0 until width).last { column -> rows.any { getRGB(column, it) and 0xFF < 200 } }

  @Test
  fun `the lines of a text go around a float and on under it`() {
    val panel = laidOut("", box(FLOAT, FLOAT) to """"float":"left"""", label() to wrapping)
    val image = panel.painted()
    val text = panel.panel.components.last()
    assertEquals(Rectangle(0, 0, WIDTH, text.height), text.bounds)
    assertTrue(image.startOf(0 until FLOAT) >= FLOAT)
    assertTrue(image.startOf(FLOAT + 16 until text.height) < 5)
    val alone = checkNotNull(TextMeasures.heightAt(text, WIDTH))
    val narrow = checkNotNull(TextMeasures.heightAt(text, WIDTH - FLOAT))
    assertTrue(text.height in alone + 1 until narrow)
  }

  @Test
  fun `the lines end before a float on the right`() {
    val image = laidOut("", box(FLOAT, FLOAT) to """"float":"right"""", label() to wrapping).painted()
    assertTrue(image.endOf(0 until FLOAT) < WIDTH - FLOAT)
    assertTrue(image.endOf(FLOAT + 16 until FLOAT * 2) > WIDTH - FLOAT)
  }

  @Test
  fun `each line follows the outline of the float`() {
    val points = """[{"x":"0%","y":"0%"},{"x":"100%","y":"100%"},{"x":"0%","y":"100%"}]"""
    val shape = """"shapeOutside":{"shape":{"kind":"polygon","points":$points}}"""
    val image = laidOut("", box(100, 100) to """"float":"left",$shape""", label() to wrapping).painted()
    val starts = listOf(0 until 12, 40 until 52, 80 until 92).map { image.startOf(it) }
    assertEquals(starts.sorted(), starts)
    assertTrue(starts.first() < 40 && starts.last() > 85)
  }

  @Test
  fun `a line goes below a float that leaves no word its room`() {
    val panel = laidOut("", box(WIDTH - 5, FLOAT) to """"float":"left"""", label("word") to wrapping)
    val image = panel.painted()
    assertTrue(image.startOf(FLOAT until FLOAT + 20) < 5)
    assertTrue(
      panel.panel.components
        .last()
        .height > FLOAT
    )
  }

  @Test
  fun `a text takes all of its width again when the float goes`() {
    val text = label()
    laidOut("", box(FLOAT, FLOAT) to """"float":"left"""", text to wrapping).at(WIDTH, HEIGHT)
    val alone = laidOut("", text to wrapping)
    alone.at(WIDTH, HEIGHT)
    assertNull(TextMeasures.besideOf(text)?.free)
    assertEquals(TextMeasures.heightAt(text, WIDTH), text.height)
  }
}
