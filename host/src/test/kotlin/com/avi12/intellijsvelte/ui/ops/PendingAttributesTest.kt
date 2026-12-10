package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.toJson
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class PendingAttributesTest {
  @Test
  fun `a value no widget took is offered again until one takes it`() {
    val pending = PendingAttributes()
    pending.note(1, "hasOwnPopup", true.toJson(), isTaken = false)
    var offers = 0

    pending.retry { _, _, _ -> ++offers > 1 }
    pending.retry { _, _, _ -> ++offers > 1 }

    assertEquals(2, offers)
    assertTrue(pending.isEmpty)
  }

  @Test
  fun `a later value that is taken replaces the one that waited`() {
    val pending = PendingAttributes()
    pending.note(1, "text", "old".toJson(), isTaken = false)
    pending.note(1, "text", "new".toJson(), isTaken = true)

    assertTrue(pending.isEmpty)
  }
}
