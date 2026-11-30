package com.avi12.intellijsvelte.decorations

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class StripeExtentTest {
  @Test
  fun `the stripe stops at the last marked line, not at the block under it`() {
    // lines of 20px, marked lines 40..100, an embed under them: the gutter area runs to 220
    assertEquals(Extent(40, 100), stripeExtent(Extent(40, 220), Extent(40, 100)))
  }

  @Test
  fun `the stripe is cut to the area when the area is smaller`() {
    assertEquals(Extent(60, 100), stripeExtent(Extent(60, 100), Extent(40, 160)))
  }

  @Test
  fun `no overlap marks nothing`() {
    assertNull(stripeExtent(Extent(0, 40), Extent(40, 100)))
  }
}
