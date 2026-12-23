package com.avi12.intellijsvelte.bridge.values

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CallHandlesTest {
  @Test
  fun `a call lets go of its own objects alone`() {
    val table = HandleTable()
    val kept = table.put("kept")
    val call = CallHandles(table)
    call.put("made")
    assertEquals(2, table.size)
    call.release()
    assertEquals(1, table.size)
    assertEquals("kept", table.get(kept))
  }
}
