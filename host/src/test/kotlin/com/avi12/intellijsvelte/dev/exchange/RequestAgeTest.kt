package com.avi12.intellijsvelte.dev.exchange

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class RequestAgeTest {
  private val ideStarted = 1_000L

  @Test
  fun `a notice an earlier run left is not shown again`() {
    assertTrue(isLeftOver(ideStarted - 1, ideStarted))
  }

  @Test
  fun `a request written while this IDE runs is handled`() {
    assertFalse(isLeftOver(ideStarted + 1, ideStarted))
  }
}
