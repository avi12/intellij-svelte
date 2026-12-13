package com.avi12.intellijsvelte.dev.errors

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class IdeErrorTest {
  private fun frame(
    owner: String,
    line: Int = 10
  ) = IdeError.Frame(owner, "run", "${owner.substringAfterLast('.')}.kt", line)

  private fun error(
    message: String = "boom",
    throwable: String? = "java.lang.IllegalStateException",
    vararg frames: IdeError.Frame
  ) = IdeError("#com.intellij.Foo", message, throwable, frames.toList())

  @Test
  fun `the first plugin frame is found through platform frames`() {
    val found = pluginFrameOf(error(frames = arrayOf(frame("com.intellij.A"), frame("com.avi12.intellijsvelte.B", 7))))
    assertEquals(7, found?.line)
  }

  @Test
  fun `hot swapped and plugin package classes count`() {
    assertTrue(isPluginClass("com.avi12.intellijsvelte.dev.Foo\$\$hot\$2"))
    assertTrue(isPluginClass("p_demo.Panel"))
    assertFalse(isPluginClass("com.intellij.openapi.Foo"))
    assertFalse(isPluginClass("up_demo.Panel"))
  }

  @Test
  fun `an error with no plugin frame is not involved unless its logger is the plugin's`() {
    assertFalse(involvesPlugin(error(frames = arrayOf(frame("com.intellij.A")))))
    assertTrue(involvesPlugin(IdeError("#com.avi12.intellijsvelte.X", "m", null, emptyList())))
  }

  @Test
  fun `write unsafe context has a mechanical fix`() {
    val hint = hintFor(error("Write-unsafe context! Model changes are allowed from write-safe contexts only"))
    assertNotNull(hint?.fix)
    assertTrue(hint?.text?.contains("nonModal") == true)
  }

  @Test
  fun `a null from a hot swapped class names the class`() {
    val hosted = frame("com.avi12.intellijsvelte.Foo\$\$hot\$3")
    val hint = hintFor(error(throwable = "java.lang.NullPointerException", frames = arrayOf(hosted)))
    assertTrue(hint?.text?.contains("Foo\$\$hot\$3") == true)
    assertNull(hint?.fix)
  }

  @Test
  fun `unknown errors have no hint`() {
    assertNull(hintFor(error("something else")))
  }

  @Test
  fun `the detail starts with the place the feed reads`() {
    val detail = detailOf(error("Write-unsafe context!", frames = arrayOf(frame("com.avi12.intellijsvelte.B", 7))))
    assertTrue(detail.startsWith("B.kt:7:1\n"))
    assertTrue(detail.contains("\nFix: "))
  }

  @Test
  fun `the same cause is reported once and a flood is cut`() {
    val filter = IdeErrorFilter(limit = 2, windowMillis = 1000)

    fun at(line: Int) = error(frames = arrayOf(frame("com.avi12.intellijsvelte.B", line)))

    assertTrue(filter.accepts(at(1), 0))
    assertFalse(filter.accepts(at(1), 1))
    assertTrue(filter.accepts(at(2), 2))
    assertFalse(filter.accepts(at(3), 3))
    assertTrue(filter.accepts(at(3), 2000))
    assertFalse(filter.accepts(error(frames = arrayOf(frame("com.intellij.A"))), 5000))
  }
}
