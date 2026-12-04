package com.avi12.intellijsvelte.checkin

import com.intellij.openapi.vcs.CheckinProjectPanel
import com.intellij.openapi.vcs.changes.CommitContext
import com.intellij.openapi.vcs.checkin.CheckinHandler
import com.intellij.openapi.vcs.checkin.CheckinHandlerFactory

/** Gives each commit one handler that asks every check-in handler of the app. */
class HostCheckinHandlerFactory : CheckinHandlerFactory() {
  override fun createHandler(
    panel: CheckinProjectPanel,
    commitContext: CommitContext
  ): CheckinHandler = HostCheckinHandler(panel.project)
}
