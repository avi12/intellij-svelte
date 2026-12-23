package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.Disposable

internal const val WHY_MISSING = "There is none yet"

/**
 * A capability the test gives and takes away, which tells of each change on the thread that makes it, as the IDE
 * does.
 */
internal class FakeCapability(
  @Volatile private var isThere: Boolean = false,
  canChange: Boolean = true
) : Disposable {
  @Volatile
  private var tell: () -> Unit = {}
  private val listening: ChangeListening = { _, onChange -> tell = onChange }

  val states =
    CapabilityStates(
      CapabilitySource(
        Capability.INDEX,
        whyMissing = { WHY_MISSING.takeUnless { isThere } },
        listen = listening.takeIf { canChange }
      )
    ).also { it.follow(this) }

  fun change(isThere: Boolean) {
    changeUnsaid(isThere)
    tell()
  }

  /** The event that tells of it is still on its way. */
  fun changeUnsaid(isThere: Boolean) {
    this.isThere = isThere
  }

  /** What work that takes it does first. */
  fun require() {
    if (!isThere) {
      throw CapabilityUnavailableException(Capability.INDEX, WHY_MISSING)
    }
  }

  override fun dispose() = Unit
}
