package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.ApplyOutcome
import com.avi12.intellijsvelte.dev.register.IndexReload
import com.intellij.util.indexing.FileBasedIndexTumbler

/** The way the IDE itself reloads the indexes around a plugin loading: only those whose version changed index again. */
internal class InternalIndexReload : IndexReload {
  override fun around(change: () -> ApplyOutcome): ApplyOutcome {
    val tumbler = FileBasedIndexTumbler("intellij-svelte dev: an index changed")
    tumbler.turnOff()
    try {
      return change()
    } finally {
      tumbler.turnOn()
    }
  }
}
