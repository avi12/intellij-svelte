package com.avi12.intellijsvelte.webview.page

import com.avi12.intellijsvelte.capabilities.failureOf
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Failure
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class PageViewsTest {
  @Test
  fun `a browser class that is not there says the project lacks the browser`() {
    val failure = browserFailure(NoClassDefFoundError("com/intellij/ui/jcef/JBCefApp"))

    assertEquals(Failure(NO_BROWSER, Capability.BROWSER), failureOf(failure))
  }

  @Test
  fun `a browser that did not start lacks nothing and keeps what went wrong`() {
    val failure = browserFailure(IllegalStateException("no process"))

    assertEquals(Failure("The IDE's browser could not be started: no process"), failureOf(failure))
  }
}
