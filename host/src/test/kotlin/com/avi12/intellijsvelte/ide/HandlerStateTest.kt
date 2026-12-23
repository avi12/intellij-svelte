package com.avi12.intellijsvelte.ide

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotSame
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test

private class Highlights {
  val shown = mutableListOf<String>()
}

private class Clips

class HandlerStateTest {
  private val state = HandlerState()

  @Test
  fun `handlers made again find what the ones before them opened`() {
    state.keep { Highlights() }.shown += "line 3"

    val found = state.keep<Highlights> { error("made twice") }

    assertEquals(listOf("line 3"), found.shown)
    assertSame(found, state.keep { Highlights() })
  }

  @Test
  fun `each area has its own`() {
    val clips: Any = state.keep { Clips() }
    assertNotSame(clips, state.keep<Any> { Highlights() })
  }

  @Test
  fun `what an area starts is started once`() {
    var started = 0
    repeat(3) { state.once("trust") { started++ } }
    state.once("badge") { started++ }
    assertEquals(2, started)
  }
}
