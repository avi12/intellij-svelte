package com.avi12.intellijsvelte.gate

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class GateAnswerTest {
  private val answer = GateAnswer()
  private var searches = 0
  private var turns = 0

  private fun ask(find: () -> Boolean): Boolean =
    answer.get(
      find = {
        searches++
        find()
      },
      onTurned = { turns++ }
    )

  @Test
  fun `an answer is kept until something changes`() {
    assertTrue(ask { true })
    assertTrue(ask { false })
    assertEquals(1, searches)
    answer.forget()
    assertFalse(ask { false })
    assertEquals(2, searches)
    assertEquals(1, turns)
  }

  @Test
  fun `the same answer after a change is no turn`() {
    ask { true }
    answer.forget()
    ask { true }
    assertEquals(0, turns)
  }

  @Test
  fun `a change heard while the answer is looked for is not lost`() {
    val isActiveBefore =
      ask {
        answer.forget()
        true
      }
    assertTrue(isActiveBefore)
    assertFalse(ask { false })
    assertEquals(1, turns)
  }

  @Test
  fun `an older search that ends late takes over the newer answer`() {
    val isActiveAfter =
      ask {
        answer.forget()
        ask { false }
        true
      }
    assertFalse(isActiveAfter)
    assertFalse(ask { true })
    assertEquals(2, searches)
    assertEquals(0, turns)
  }
}
