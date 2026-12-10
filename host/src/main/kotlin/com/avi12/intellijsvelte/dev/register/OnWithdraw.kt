package com.avi12.intellijsvelte.dev.register

import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.util.Disposer

/**
 * Runs [takeBack] when [parent] goes, except as the IDE exits: its services are gone by then, asking one for anything
 * throws, and nothing is left to take a contribution back from.
 */
internal fun onWithdraw(
  parent: Disposable,
  takeBack: () -> Unit
) = Disposer.register(parent) {
  val isExiting = ApplicationManager.getApplication().isDisposed
  if (!isExiting) {
    takeBack()
  }
}
