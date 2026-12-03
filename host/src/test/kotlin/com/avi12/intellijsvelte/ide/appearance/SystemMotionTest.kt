package com.avi12.intellijsvelte.ide.appearance

import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.condition.EnabledOnOs
import org.junit.jupiter.api.condition.OS

class SystemMotionTest {
  @Test
  @EnabledOnOs(OS.WINDOWS)
  fun `Windows says whether it asks for less motion`() {
    assertNotNull(isSystemMotionReduced())
  }
}
