package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.split.SplitSide
import com.avi12.intellijsvelte.wire.Capability
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CapabilityChangesTest {
  private val index = FakeCapability()

  /**
   * What a host on [side] tells its app while the index comes and goes. The dispatcher collects at each change, on the
   * thread that makes it.
   */
  private fun toldOn(
    side: SplitSide,
    dispatcher: CoroutineDispatcher = Dispatchers.Unconfined
  ): List<Pair<String, Boolean>> {
    val told = mutableListOf<Pair<String, Boolean>>()
    val states = mapOf(Capability.INDEX to index.states.states)
    followChanges(CoroutineScope(dispatcher), side, states) { capability, state ->
      told += capability to state.isAvailable
    }
    index.change(isThere = true)
    index.change(isThere = false)
    return told
  }

  @Test
  fun `the app hears each change after the first state, in order`() {
    val changes = listOf(Capability.INDEX to true, Capability.INDEX to false)
    assertEquals(changes, toldOn(SplitSide.WHOLE))
    assertEquals(changes, toldOn(SplitSide.BACKEND))
  }

  @Test
  fun `a frontend tells nothing, as the backend does and counts its own changes`() {
    assertEquals(emptyList<Pair<String, Boolean>>(), toldOn(SplitSide.FRONTEND))
  }
}
