package com.avi12.intellijsvelte.ui.access

import com.avi12.intellijsvelte.ui.Attribute
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class AccessibleNamesTest {
  @Test
  fun `the label wins over the text, the tooltip, the placeholder and the icon`() {
    val all =
      AccessibleSources(
        label = "Open",
        text = "Text",
        tooltip = "Tip",
        placeholder = "Hint",
        iconName = "AllIcons.Vcs.History"
      )
    assertEquals("Open", AccessibleNames.name(all))
    assertEquals("Text", AccessibleNames.name(all.copy(label = null)))
    assertEquals("Tip", AccessibleNames.name(all.copy(label = null, text = " ")))
    assertEquals("Hint", AccessibleNames.name(all.copy(label = null, text = null, tooltip = null)))
    assertEquals("History", AccessibleNames.name(AccessibleSources(iconName = "AllIcons.Vcs.History")))
  }

  @Test
  fun `a component that says nothing in words has no name`() {
    assertNull(AccessibleNames.name(AccessibleSources()))
  }

  @Test
  fun `an icon is named in words`() {
    assertEquals("Cwm mic on", AccessibleNames.iconWords("AllIcons.CodeWithMe.CwmMicOn"))
    assertNull(AccessibleNames.iconWords(null))
  }

  @Test
  fun `the description is the given one, else a tooltip the name does not already say`() {
    assertEquals(
      "More",
      AccessibleNames.description(AccessibleSources(label = "A", description = "More", tooltip = "T"))
    )
    assertEquals("T", AccessibleNames.description(AccessibleSources(label = "A", tooltip = "T")))
    assertNull(AccessibleNames.description(AccessibleSources(tooltip = "T")))
  }

  @Test
  fun `attributes fill the sources and removing one clears it`() {
    val named = AccessibleSources().with(Attribute.LABEL, "Go").with(Attribute.LIVE, "assertive")
    assertEquals("Go", named.label)
    assertEquals(LiveMode.ASSERTIVE, named.live)
    assertNull(named.with(Attribute.LABEL, null).label)
    assertEquals(named, named.with(Attribute.IS_ENABLED, "false"))
  }

  @Test
  fun `only a live component that says something new is announced`() {
    val quiet = AccessibleSources(text = "Working")
    val live = quiet.copy(live = LiveMode.POLITE)
    assertFalse(AccessibleNames.shouldAnnounce(live, live))
    assertFalse(AccessibleNames.shouldAnnounce(quiet, quiet.copy(text = "Done")))
    assertFalse(AccessibleNames.shouldAnnounce(live, live.copy(text = null)))
    assertTrue(AccessibleNames.shouldAnnounce(live, live.copy(text = "Done")))
    assertTrue(AccessibleNames.shouldAnnounce(AccessibleSources(live = LiveMode.POLITE), live))
  }

  @Test
  fun `an alternative text of generated content is said beside the text`() {
    assertEquals(
      "Name required",
      AccessibleNames.name(AccessibleSources(text = "Name", generated = null to "required"))
    )
    assertEquals("Logo", AccessibleNames.name(AccessibleSources(text = "Acme", replacement = "Logo")))
    assertEquals(
      "Search",
      AccessibleNames.name(
        AccessibleSources(
          label = "Search",
          text = "x",
          generated =
            "new" to null
        )
      )
    )
  }
}
