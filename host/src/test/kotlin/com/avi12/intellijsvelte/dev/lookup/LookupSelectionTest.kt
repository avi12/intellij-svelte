package com.avi12.intellijsvelte.dev.lookup

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class LookupSelectionTest {
  @Test
  fun `the picked row is picked again where it moved to`() {
    assertEquals(2, LookupSelection.restoredIndex("flex", "block", listOf("block", "grid", "flex")))
  }

  @Test
  fun `a row that is gone leaves the pick to the platform`() {
    assertNull(LookupSelection.restoredIndex("flex", "block", listOf("block", "grid")))
  }

  @Test
  fun `a row already picked is not moved`() {
    assertNull(LookupSelection.restoredIndex("flex", "flex", listOf("flex", "grid")))
  }

  @Test
  fun `nothing picked before means nothing to restore`() {
    assertNull(LookupSelection.restoredIndex(null, "flex", listOf("flex")))
  }
}
