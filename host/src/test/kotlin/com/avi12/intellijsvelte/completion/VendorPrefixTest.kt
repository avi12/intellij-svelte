package com.avi12.intellijsvelte.completion

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class VendorPrefixTest {
  @Test
  fun `every prefix comes off and a plain value stays`() {
    for (prefix in VendorPrefix.all) {
      assertEquals("grab", VendorPrefix.strip("${prefix}grab"))
    }
    assertEquals("grab", VendorPrefix.strip("grab"))
    assertEquals("-custom-grab", VendorPrefix.strip("-custom-grab"))
  }
}
