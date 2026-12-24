package com.avi12.intellijsvelte.ui.style.motion.timing

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private const val CLOSE = 0.001

class EasingTest {
  private fun at(
    words: String,
    vararg times: Double,
  ): List<Double> {
    val easing = checkNotNull(Easing.of(words.split(' '))) { words }
    return times.map { easing.progress(it) }
  }

  private fun assertAt(
    words: String,
    vararg expected: Pair<Double, Double>,
  ) {
    for ((time, progress) in expected) {
      assertEquals(progress, at(words, time).single(), CLOSE, "$words at $time")
    }
  }

  @Test
  fun `a curve starts and ends at its ends and may overshoot between`() {
    assertAt("0.25 0.1 0.25 1", 0.0 to 0.0, 0.5 to 0.802, 1.0 to 1.0)
    assertEquals(true, at("0.68 -0.55 0.27 1.55", 0.8).single() > 1)
  }

  @Test
  fun `steps are taken where their word says`() {
    assertAt("steps 4 jump-end", 0.0 to 0.0, 0.24 to 0.0, 0.25 to 0.25, 1.0 to 1.0)
    assertAt("steps 4 jump-start", 0.0 to 0.25, 0.25 to 0.5, 1.0 to 1.0)
    assertAt("steps 3 jump-none", 0.0 to 0.0, 0.4 to 0.5, 0.9 to 1.0)
    assertAt("steps 1 jump-both", 0.0 to 0.5, 0.9 to 0.5, 1.0 to 1.0)
    assertEquals(0.0, Easing.of(listOf("steps", "4", "jump-start"))?.progress(0.0, isBefore = true))
  }

  @Test
  fun `linear goes from point to point`() {
    assertAt("linear 0:0 0.25:1 0.5:0.5 0.5:0 1:1", 0.125 to 0.5, 0.375 to 0.75, 0.5 to 0.0, 0.75 to 0.5, 1.0 to 1.0)
    assertAt("linear 0:0.3", 0.0 to 0.3, 1.0 to 0.3)
  }

  @Test
  fun `words of an engine newer than the host are no easing`() {
    for (words in listOf("spring 1", "steps 0 jump-end", "steps 1 jump-none", "linear 0", "1 2 3")) {
      assertNull(Easing.of(words.split(' ')), words)
    }
  }
}
