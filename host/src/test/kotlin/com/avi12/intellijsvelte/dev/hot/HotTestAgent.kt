package com.avi12.intellijsvelte.dev.hot

import java.lang.instrument.Instrumentation

/**
 * Gives the test that attaches it the JVM's instrumentation, as a hot-swap agent has it in an IDE. Its parameters are
 * nullable, so loading it needs no Kotlin runtime check.
 */
object HotTestAgent {
  /** Where the instrumentation is left: the agent and the test may be of different class loaders. */
  const val INSTRUMENTATION = "intellij.svelte.test.instrumentation"

  @JvmStatic
  fun agentmain(
    ignored: String?,
    instrumentation: Instrumentation?
  ) {
    System.getProperties()[INSTRUMENTATION] = instrumentation
  }
}
