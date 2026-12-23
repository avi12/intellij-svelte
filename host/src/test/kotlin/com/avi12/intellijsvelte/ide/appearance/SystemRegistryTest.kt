package com.avi12.intellijsvelte.ide.appearance

import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.condition.EnabledOnOs
import org.junit.jupiter.api.condition.OS

class SystemRegistryTest {
  @Test
  @EnabledOnOs(OS.WINDOWS)
  fun `Windows says whether it inverts the screen and draws transparency`() {
    assertNotNull(isSystemColorInverted())
    assertNotNull(isSystemTransparencyReduced())
  }
}
