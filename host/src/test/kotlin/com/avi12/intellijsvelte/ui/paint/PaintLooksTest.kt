package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.ScrollbarWidth
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TextAlign
import com.avi12.intellijsvelte.ui.style.box.Corners
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class PaintLooksTest {
  private fun parse(text: String) = Style.parse(JsonReader(text).readDocument())

  @Test
  fun `border none asks for no outline, a background alone does not`() {
    assertTrue(BoxLook.from(parse("""{"borderWidth":0}""")).isBorderless)
    assertFalse(BoxLook.from(parse("""{"borderWidth":0}""")).isDefault)
    assertFalse(BoxLook.from(parse("""{"backgroundColor":"#ffffff"}""")).isBorderless)
  }

  @Test
  fun `reads the text keys`() {
    val appearance =
      parse("""{"textAlign":"center","letterSpacing":1.5,"textDecoration":"line-through","whiteSpace":"nowrap"}""")
        .appearance
    assertEquals(TextAlign.CENTER, appearance.textAlign)
    assertEquals(1.5, appearance.letterSpacing)
    assertEquals(true, appearance.isStruckThrough)
    assertEquals(false, appearance.isUnderlined)
    assertEquals(false, appearance.isWrapping)
    assertTrue(parse("""{"letterSpacing":1}""").hasFont)
    assertNull(Style().appearance.isWrapping)
  }

  @Test
  fun `a placeholder takes a font style and weight`() {
    val text = TextLook.from(parse("""{"parts":{"placeholder":{"fontStyle":"italic","fontWeight":700}}}"""))
    assertTrue(text.isPlaceholderItalic)
    assertTrue(text.isPlaceholderBold)
  }

  @Test
  fun `reads the painting keys and the parts of the style`() {
    val style =
      parse(
        """{"borderWidth":2,"borderColor":"#112233","borderRadius":6,"accentColor":"#0088ff",
          "caretColor":"#ff0000","scrollbarThumb":"#444444","scrollbarTrack":"#111111","scrollbarWidth":"thin",
          "textDecoration":"underline",
          "parts":{"track":{"backgroundColor":"#eeeeee","borderRadius":3},"fill":{"backgroundColor":"#0088ff"},
          "unknown":{"color":"#000000"}}}"""
      )
    assertEquals(2, style.appearance.borderWidth)
    assertEquals(0xFF112233.toInt(), style.appearance.borderColor)
    assertEquals(6, style.appearance.borderRadius)
    assertEquals(ScrollbarWidth.THIN, style.appearance.scrollbarWidth)
    assertEquals(true, style.appearance.isUnderlined)
    assertEquals(setOf(Part.TRACK, Part.FILL), style.parts.keys)
    assertEquals(3, style.part(Part.TRACK).appearance.borderRadius)
    assertEquals(Style(), style.part(Part.PLACEHOLDER))
  }

  @Test
  fun `a box is painted by the style only when it asks for a fill, an outline or corners`() {
    assertTrue(BoxLook.from(Style()).isDefault)
    assertFalse(BoxLook.from(parse("""{"paddingTop":2}""")).isPainted)
    assertFalse(BoxLook.from(parse("""{"paddingTop":2}""")).isDefault)
    assertEquals(Edges(top = 2), BoxLook.from(parse("""{"paddingTop":2}""")).padding)
    assertTrue(BoxLook.from(parse("""{"backgroundColor":"#ffffff"}""")).isPainted)
    assertTrue(BoxLook.from(parse("""{"borderWidth":1}""")).hasOutline)
    assertTrue(BoxLook.from(parse("""{"borderRadius":4}""")).isPainted)
  }

  @Test
  fun `a progress bar reads its track and fill from the parts, then from background-color and accent-color`() {
    val plain = ProgressLook.from(parse("""{"backgroundColor":"#eeeeee","accentColor":"#0088ff","borderRadius":4}"""))
    assertEquals(
      ProgressLook(0xFFEEEEEE.toInt(), 0xFF0088FF.toInt(), Corners.uniform(4.0), Corners.uniform(4.0)),
      plain
    )
    val parts =
      ProgressLook.from(
        parse(
          """{"backgroundColor":"#eeeeee","accentColor":"#0088ff",
            "parts":{"track":{"backgroundColor":"#222222","borderRadius":8},"fill":{"backgroundColor":"#00ff00","borderRadius":2}}}"""
        )
      )
    assertEquals(
      ProgressLook(0xFF222222.toInt(), 0xFF00FF00.toInt(), Corners.uniform(8.0), Corners.uniform(2.0)),
      parts
    )
    assertTrue(ProgressLook.from(Style()).isDefault)
  }

  @Test
  fun `scroll bars and text inputs read their own keys`() {
    val bars = ScrollbarLook.from(parse("""{"scrollbarThumb":"#444444","scrollbarWidth":"none"}"""))
    assertEquals(ScrollbarLook(0xFF444444.toInt(), null, ScrollbarWidth.NONE), bars)
    assertTrue(ScrollbarLook.from(Style()).isDefault)
    val text =
      TextLook.from(
        parse(
          """{"caretColor":"#ff0000","parts":{"placeholder":{"color":"#888888"},
            "selection":{"backgroundColor":"#0000ff","color":"#ffffff"}}}"""
        )
      )
    assertEquals(TextLook(0xFFFF0000.toInt(), 0xFF0000FF.toInt(), 0xFFFFFFFF.toInt(), 0xFF888888.toInt()), text)
    assertNull(TextLook.from(Style()).caret)
  }

  @Test
  fun `text on an accent is black on a light fill and white on a dark one`() {
    assertEquals(0xFF000000.toInt(), readableOn(0xFFFFEB3B.toInt()))
    assertEquals(0xFFFFFFFF.toInt(), readableOn(0xFF0D47A1.toInt()))
  }

  @Test
  fun `the state set reports a change once and lists what holds`() {
    val states = HostStateSet()
    assertTrue(states.set(HostState.HOVER, true))
    assertFalse(states.set(HostState.HOVER, true))
    assertTrue(states.set(HostState.FOCUS, true))
    assertEquals("""{"states":["hover","focus"]}""", JsonWriter.write(states.payload()))
    assertTrue(states.set(HostState.HOVER, false))
    assertFalse(states.set(HostState.ACTIVE, false))
  }
}
