package com.avi12.intellijsvelte.language

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LanguageKindRefreshTest {
  private val kind = LanguageKind.PREVIEWS

  @Test
  fun `a provider that is named is the only one whose answers go stale`() {
    val beforeA = kind.refreshesOf("a")
    val beforeB = kind.refreshesOf("b")
    val beforeAll = kind.refreshes
    kind.refresh("a")
    assertEquals(beforeA + 1, kind.refreshesOf("a"))
    assertEquals(beforeB, kind.refreshesOf("b"))
    assertEquals(beforeAll + 1, kind.refreshes)
  }

  @Test
  fun `a refresh of the whole kind makes every provider stale`() {
    val beforeA = kind.refreshesOf("c")
    val beforeB = kind.refreshesOf("d")
    kind.refresh()
    assertEquals(beforeA + 1, kind.refreshesOf("c"))
    assertEquals(beforeB + 1, kind.refreshesOf("d"))
  }
}
