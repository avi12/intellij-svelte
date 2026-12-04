package com.avi12.intellijsvelte.dev.resources

import com.intellij.openapi.components.Service

/** Counts the times a development run's grammars changed, so each is read from disk anew. */
@Service(Service.Level.APP)
internal class GrammarGenerations {
  @Volatile var current: Int = 0
    private set

  fun advance() {
    current += 1
  }
}
