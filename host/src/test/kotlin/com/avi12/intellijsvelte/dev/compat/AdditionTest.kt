package com.avi12.intellijsvelte.dev.compat

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class AdditionTest {
  private val live = mutableSetOf("old")

  private fun addExcept(
    broken: String,
    failure: Throwable
  ): (String) -> Throwable? =
    { item ->
      val isBroken = item == broken
      if (isBroken) {
        failure
      } else {
        live += item
        null
      }
    }

  private fun swapIn(add: (String) -> Throwable?): Addition<String> {
    live -= "old"
    return addOrUndo(listOf("first", "second"), listOf("old"), add) { live -= it }
  }

  @Test
  fun `a change of the build takes the new ones out and puts the old one back`() {
    val addition = swapIn(addExcept("second", NoSuchMethodError("gone")))
    assertEquals(setOf("old"), live)
    assertEquals("gone", addition.buildChange?.message)
    assertEquals(emptyList<Pair<String, Throwable>>(), addition.lost)
  }

  @Test
  fun `a mistake of the plugin's own is reported and the rest stays`() {
    val addition = swapIn(addExcept("second", IllegalStateException("names no class")))
    assertEquals(setOf("first"), live)
    assertEquals(null, addition.buildChange)
    assertEquals(listOf("second"), addition.failures.map { it.first })
  }

  @Test
  fun `an old one that cannot return is named`() {
    val addition = swapIn { NoSuchMethodError(it) }
    assertEquals(listOf("old"), addition.lost.map { it.first })
  }
}
