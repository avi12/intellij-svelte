package com.avi12.intellijsvelte.inlays

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class AppInlayRendererTest {
  @Test
  fun `an inlay of the app is its own, whichever generation of its class drew it`() {
    assertTrue(AppInlays.isOwn(OwnRenderer()))
  }

  @Test
  fun `a renderer of another package or none is not`() {
    assertFalse(AppInlays.isOwn(Any()))
    assertFalse(AppInlays.isOwn(null))
  }

  private class OwnRenderer
}
