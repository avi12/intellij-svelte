package com.avi12.intellijsvelte.webview.page

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class PageViewOpeningTest {
  @Test
  fun `a missing browser class says the IDE has no browser`() {
    val refusal = PageViewOpening.refused(NoClassDefFoundError("com/intellij/ui/jcef/JBCefApp"))

    assertEquals(UnavailableReason.NO_BROWSER, refusal.reason)
    assertEquals(UnavailableReason.NO_BROWSER.description, refusal.message)
  }

  @Test
  fun `any other failure keeps what went wrong`() {
    val refusal = PageViewOpening.refused(IllegalStateException("no process"))

    assertEquals(UnavailableReason.FAILED, refusal.reason)
    assertEquals("${UnavailableReason.FAILED.description}: no process", refusal.message)
  }
}
