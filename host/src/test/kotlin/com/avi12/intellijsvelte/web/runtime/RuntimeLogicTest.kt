package com.avi12.intellijsvelte.web.runtime

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.nio.file.Path

internal class RuntimeLogicTest {
  @Test
  fun `the user is idle once past the threshold, and back at the next input`() {
    var time = 0L
    val clock = IdleClock { time }
    time = 999
    assertFalse(clock.passed(1000))
    assertEquals(1L, clock.millisecondsUntilIdle(1000))
    time = 1000
    assertTrue(clock.passed(1000))
    assertFalse(clock.passed(1000))
    assertTrue(clock.input())
    assertFalse(clock.input())
    assertEquals(0L, clock.quietMilliseconds())
  }

  @Test
  fun `proxy exceptions split into hosts`() {
    assertEquals(listOf("localhost", "*.local"), bypassList(" localhost, *.local ,"))
  }

  @Test
  fun `an address is a path or a file URL`() {
    val file = Path.of("public", "a b.html").toAbsolutePath()
    assertEquals(file, pathOfAddress(file.toString()))
    assertEquals(file, pathOfAddress(file.toUri().toString()))
  }
}
