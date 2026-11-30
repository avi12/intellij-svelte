package com.avi12.intellijsvelte.icons

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class IconNamesTest {
  @Test
  fun `a name is the holder class, its nested classes and the field`() {
    assertEquals(IconField("com.intellij.icons.AllIcons\$Actions", "Copy"), IconNames.parse("AllIcons.Actions.Copy"))
    assertEquals(IconField("com.intellij.icons.AllIcons\$A\$B", "C"), IconNames.parse("AllIcons.A.B.C"))
  }

  @Test
  fun `text that is not a name of three or more identifiers is no icon`() {
    assertNull(IconNames.parse("Copy"))
    assertNull(IconNames.parse("AllIcons.Copy"))
    assertNull(IconNames.parse("AllIcons.Actions."))
    assertNull(IconNames.parse("../etc/passwd"))
    assertNull(IconNames.parse("AllIcons.Actions.Copy; rm"))
  }
}
