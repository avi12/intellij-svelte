package com.avi12.intellijsvelte.dev.hot;

import java.lang.instrument.Instrumentation;

/** Gives the test that attaches it the JVM's instrumentation, as the hot-swap agent has it in an IDE. */
public final class HotTestAgent {
  /** Where the instrumentation is left: the agent and the test may be of different class loaders. */
  static final String INSTRUMENTATION = "intellij.svelte.test.instrumentation";

  private HotTestAgent() {}

  public static void agentmain(String argument, Instrumentation instrumentation) {
    System.getProperties().put(INSTRUMENTATION, instrumentation);
  }
}
