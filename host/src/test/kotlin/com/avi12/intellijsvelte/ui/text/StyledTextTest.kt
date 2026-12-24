package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JPanel
import javax.swing.JProgressBar
import javax.swing.JSlider
import javax.swing.JTextArea

private const val WORDS = "The quick brown fox jumps over the lazy dog and runs away from it all"
private const val NARROW = 120

@ExtendWith(OnUiThread::class)
internal class StyledTextTest {
  private fun lineHeight() = StyledLabel("x", """{"whiteSpace":"normal"}""").label.preferredSize.height

  @Test
  fun `a label is one line until its style wraps it`() {
    assertNull(TextViews.of(StyledLabel(WORDS, "{}").label))
    val wrapped = StyledLabel(WORDS, """{"whiteSpace":"normal"}""")
    val lines = wrapped.heightAt(NARROW) / lineHeight()
    assertTrue(lines >= 3, "$lines lines")
    assertEquals(lineHeight(), wrapped.label.preferredSize.height)
  }

  @Test
  fun `a clamped text keeps so many lines`() {
    assertEquals(lineHeight() * 2, StyledLabel(WORDS, """{"lineClamp":2}""").heightAt(NARROW))
  }

  @Test
  fun `a style that goes gives the plain text back`() {
    val label = StyledLabel(WORDS, """{"whiteSpace":"normal"}""")
    assertNotNull(TextViews.of(label.label))
    label.restyle("{}")
    assertNull(TextViews.of(label.label))
  }

  @Test
  fun `a new text and a new font keep the style`() {
    val label = StyledLabel("one", """{"textDecoration":"overline"}""")
    val short = label.label.preferredSize.width
    label.label.text = "one and more"
    assertTrue(label.label.preferredSize.width > short)
    label.label.font = label.label.font.deriveFont(30f)
    assertNotNull(TextViews.of(label.label))
  }

  @Test
  fun `a line of its own color is under the text and leaves room for its tails`() {
    val line = """"textDecoration":"underline","textDecorationColor":"#ff0000","textDecorationThickness":2"""
    val style = """{$line,"fontSize":30}"""
    val plain = StyledLabel("nnnnnn", style).painted()
    val tailed = StyledLabel("nngnn", style).painted()
    val whole = plain.columnsOf(::isRed)
    assertEquals(whole.last() - whole.first() + 1, whole.size, "the line is whole under letters without tails")
    val cut = tailed.columnsOf(::isRed)
    assertTrue(cut.last() - cut.first() + 1 > cut.size, "the line has a gap at the tail")
    assertTrue(plain.rowsOf(::isRed).first() > plain.rowsOf(::isDark).last() - 1)
  }

  @Test
  fun `a vertical text is as tall as it was wide`() {
    val across = StyledLabel("Sideways", """{"textDecoration":"overline"}""").label.preferredSize
    val down = StyledLabel("Sideways", """{"writingMode":"sideways-rl"}""").label.preferredSize
    assertEquals(across.width.toDouble(), down.height.toDouble(), 3.0)
    assertTrue(down.width < down.height)
  }

  @Test
  fun `a justified line fills its box and the last one does not`() {
    val image = StyledLabel(WORDS, """{"textAlign":"justify"}""").let { it.painted(NARROW, it.heightAt(NARROW)) }
    val first = image.getSubimage(0, 0, NARROW, lineHeight()).columnsOf(::isDark)
    val last = image.getSubimage(0, image.height - lineHeight(), NARROW, lineHeight()).columnsOf(::isDark)
    assertTrue(first.last() >= NARROW - 3, "the first line ends at ${first.last()}")
    assertTrue(last.last() < NARROW - 10, "the last line ends at ${last.last()}")
  }

  @Test
  fun `generated content has a look of its own`() {
    val label = StyledLabel("Name", """{"parts":{"after":{"content":" *","color":"#ff0000"}}}""")
    assertEquals("Name", label.label.text)
    val image = label.painted()
    assertTrue(image.columnsOf(::isRed).first() > image.columnsOf(::isDark).last())
  }

  @Test
  fun `a picture takes the place of a text`() {
    val stop = """{"color":-65536,"at":{"amount":0,"isShare":true}}"""
    val pieces = """"contentPieces":[{"kind":"linear","angle":90,"stops":[$stop,$stop]}]"""
    val replaced = StyledLabel("A long text", """{"color":"#0000ff",$pieces}""")
    assertTrue(replaced.label.preferredSize.width < 40)
    assertTrue(replaced.painted(60, 20).columnsOf(::isRed).isNotEmpty())
  }

  @Test
  fun `a text from the right starts at the right`() {
    val image =
      StyledLabel(
        "one two",
        """{"direction":"rtl","whiteSpace":"normal"}"""
      ).painted(NARROW * 2, lineHeight())
    assertTrue(image.columnsOf(::isDark).first() > NARROW)
  }

  @Test
  fun `trimming leaves the capitals alone`() {
    val style = """{"textBoxTrim":"trim-both","textBoxEdge":"cap alphabetic","fontSize":40}"""
    val image = StyledLabel("HEH", style).painted()
    val rows = image.rowsOf(::isDark)
    assertTrue(
      rows.first() <= 1 && rows.last() >= image.height - 2,
      "ink from ${rows.first()} to ${rows.last()} of ${image.height}"
    )
  }

  @Test
  fun `a fitted text fills its width`() {
    val label = StyledLabel("Fit", """{"textFit":"grow"}""")
    label.label.setSize(NARROW, 1)
    val image = label.painted(NARROW, label.heightAt(NARROW))
    assertTrue(image.columnsOf(::isDark).last() > NARROW - 8)
  }

  @Test
  fun `a cut line ends in the mark of its style`() {
    val label = StyledLabel(WORDS, """{"textOverflow":[null,"+"]}""")
    val cut = checkNotNull(TextViews.of(label.label)).text
    assertTrue(cut.isCutAt(NARROW.toDouble()) || label.label.preferredSize.width > NARROW)
    assertEquals(lineHeight(), label.heightAt(NARROW))
  }

  @Test
  fun `a combined text is as tall as one letter`() {
    val style = """{"writingMode":"vertical-rl","textCombine":"all","fontSize":20}"""
    assertEquals(
      20.0,
      StyledLabel("2026", style)
        .label.preferredSize.height
        .toDouble(),
      2.0
    )
  }

  @Test
  fun `the first letter is written as its part says`() {
    val part = """"first-letter":{"textTransform":"uppercase","color":"#ff0000"}"""
    val image = StyledLabel("word", """{"parts":{$part}}""").painted()
    assertTrue(image.columnsOf(::isRed).last() < image.width / 2)
  }

  @Test
  fun `the mark of a list item stands before its box`() {
    val panel = JPanel(null)
    val item = StyledLabel("Item", """{"parts":{"marker":{"content":"1. ","color":"#ff0000"}}}""").label
    item.setBounds(40, 0, 60, 20)
    panel.add(item)
    panel.setSize(100, 20)
    val image = BufferedImage(100, 20, BufferedImage.TYPE_INT_RGB)
    val pen = image.createGraphics()
    pen.color = Color.WHITE
    pen.fillRect(0, 0, 100, 20)
    EffectsPainter.paintChildren(panel, pen)
    pen.dispose()
    val red = image.columnsOf(::isRed)
    assertTrue(
      red.isNotEmpty() && red.last() < 40 && red.first() > 15,
      "red from ${red.firstOrNull()} to ${red.lastOrNull()}"
    )
  }

  @Test
  fun `a vertical slider and progress bar start at the top`() {
    val slider = JSlider()
    val bar = JProgressBar()
    val style = Style.parse(JsonReader("""{"writingMode":"vertical-lr"}""").readDocument())
    VerticalControls.apply(slider, style)
    VerticalControls.apply(bar, style)
    assertTrue(slider.orientation == JSlider.VERTICAL && slider.inverted)
    assertEquals(JProgressBar.VERTICAL, bar.orientation)
    VerticalControls.apply(slider, Style())
    assertTrue(slider.orientation == JSlider.HORIZONTAL && !slider.inverted)
  }

  @Test
  fun `a text area takes the breaks and the tabs of its style`() {
    val area = JTextArea()
    TextAreaLines.apply(area, Style())
    assertTrue(area.lineWrap && area.wrapStyleWord)
    TextAreaLines.apply(area, Style.parse(JsonReader("""{"wordBreak":"break-all","tabSize":2}""").readDocument()))
    assertTrue(!area.wrapStyleWord)
    assertEquals(2, area.tabSize)
    TextAreaLines.apply(area, Style.parse(JsonReader("""{"whiteSpace":"pre"}""").readDocument()))
    assertTrue(!area.lineWrap)
  }
}
