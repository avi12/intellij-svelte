package com.avi12.intellijsvelte.workspace

import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.event.KeyEvent

class WorkspaceTest {
  @Test
  fun `meta is the Windows key on Windows alone`() {
    val onWindows = KeyChords.parse(keys = "meta H", isWindows = true)
    val elsewhere = KeyChords.parse(keys = "meta H")
    assertEquals(listOf(KeyEvent.VK_WINDOWS), onWindows.modifiers)
    assertEquals(listOf(KeyEvent.VK_META), elsewhere.modifiers)
  }

  @Test
  fun `a key alone is pressed and released`() {
    val chord = KeyChords.parse("ENTER")
    assertEquals(KeyChord(emptyList(), KeyEvent.VK_ENTER), chord)
    assertEquals(listOf(KeyPress(KeyEvent.VK_ENTER, true), KeyPress(KeyEvent.VK_ENTER, false)), chord.presses())
  }

  @Test
  fun `modifiers go down before the key and come up after it, in reverse`() {
    val chord = KeyChords.parse("control shift P")
    assertEquals(KeyChord(listOf(KeyEvent.VK_CONTROL, KeyEvent.VK_SHIFT), KeyEvent.VK_P), chord)
    assertEquals(
      listOf(
        KeyPress(KeyEvent.VK_CONTROL, true),
        KeyPress(KeyEvent.VK_SHIFT, true),
        KeyPress(KeyEvent.VK_P, true),
        KeyPress(KeyEvent.VK_P, false),
        KeyPress(KeyEvent.VK_SHIFT, false),
        KeyPress(KeyEvent.VK_CONTROL, false)
      ),
      chord.presses()
    )
  }

  @Test
  fun `case, plus signs and the names a keyboard prints are understood`() {
    assertEquals(KeyChords.parse("control shift P"), KeyChords.parse("Ctrl+Shift+p"))
    assertEquals(KeyChord(listOf(KeyEvent.VK_META), KeyEvent.VK_C), KeyChords.parse("cmd c"))
    assertEquals(KeyChord(listOf(KeyEvent.VK_ALT), KeyEvent.VK_F10), KeyChords.parse(" option  f10 "))
    assertEquals(KeyChord(emptyList(), KeyEvent.VK_SPACE), KeyChords.parse("space"))
  }

  @Test
  fun `what is not a keystroke is refused, saying how one is written`() {
    for (keys in listOf("", "hello world", "control shift nothing", "typed a")) {
      val failure = assertThrows(IllegalArgumentException::class.java) { KeyChords.parse(keys) }
      assertTrue(failure.message.orEmpty().contains("control shift P"), keys)
    }
  }

  @Test
  fun `an opaque colour is six digits and a translucent one eight`() {
    assertEquals("#2b2d30", hexOf(Color(0x2b, 0x2d, 0x30)))
    assertEquals("#000000", hexOf(Color.BLACK))
    assertEquals("#214283cc", hexOf(Color(0x21, 0x42, 0x83, 0xcc)))
  }

  @Test
  fun `every documented colour is answered, a missing one with the fallback`() {
    val payload =
      themeColorsPayload(Color.WHITE) { color -> Color.RED.takeIf { color == ThemeColor.ERROR } }
    val json = JsonWriter.write(payload)
    val keys =
      listOf(
        "background",
        "foreground",
        "selection",
        "caret",
        "lineNumber",
        "gutterBackground",
        "accent",
        "border",
        "error",
        "warning",
        "info",
        "link"
      )
    assertEquals(keys, ThemeColor.entries.map { it.key })
    for (key in keys) {
      val isErrorKey = key == "error"
      val expected =
        if (isErrorKey) {
          "#ff0000"
        } else {
          "#ffffff"
        }
      assertTrue(json.contains("\"$key\":\"$expected\""), key)
    }
  }

  @Test
  fun `changed paths are handed over once each, in the order they first changed`() {
    val batch = PathBatch()
    batch.add(listOf("/app/a.ts", "/app/b.ts"))
    batch.add(listOf("/app/a.ts", "/app/c.ts"))
    assertEquals(listOf("/app/a.ts", "/app/b.ts", "/app/c.ts"), batch.drain())
    assertEquals(emptyList<String>(), batch.drain())
  }

  @Test
  fun `only the folder and what is in it count as inside`() {
    assertTrue(isInside("/app/src/a.ts", "/app"))
    assertTrue(isInside("/app", "/app"))
    assertTrue(isInside("/app/a.ts", "/app/"))
    assertFalse(isInside("/application/a.ts", "/app"))
    assertFalse(isInside("/other/a.ts", "/app"))
  }
}
