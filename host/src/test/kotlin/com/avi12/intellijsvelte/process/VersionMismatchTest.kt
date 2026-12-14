package com.avi12.intellijsvelte.process

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class VersionMismatchTest {
  @Test
  fun `names both versions and tells a development run that the swap is awaited, never a restart`() {
    val text = versionMismatch(37, 36, isDevelopment = true)
    assertTrue("version 37" in text && "version 36" in text)
    assertTrue("intellij-svelte problems" in text)
    assertFalse("Restart" in text)
    assertFalse("intellij-svelte build" in text)
  }

  @Test
  fun `tells a built plugin to rebuild`() {
    assertTrue("intellij-svelte build" in versionMismatch(37, 36, isDevelopment = false))
  }
}
