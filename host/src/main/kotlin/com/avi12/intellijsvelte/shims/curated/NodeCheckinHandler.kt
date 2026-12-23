package com.avi12.intellijsvelte.shims.curated

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.shims.ExtensionCall
import com.avi12.intellijsvelte.shims.OfProject
import com.avi12.intellijsvelte.shims.Projections
import com.avi12.intellijsvelte.shims.ValueKind
import com.avi12.intellijsvelte.shims.Waiting
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.ui.Messages
import com.intellij.openapi.vcs.CheckinProjectPanel
import com.intellij.openapi.vcs.checkin.CheckinHandler

/**
 * A pre-commit check whose verdict comes from the extension's `beforeCheckin`: it gets the commit message and the
 * project's name and path, and answers with the reason to stop the commit, or nothing to let it through.
 *
 * It bears no `HostExtension` itself: the class the build writes adds it to the one it makes, unless the extension
 * needs an index.
 */
internal open class NodeCheckinHandler(
  private val panel: CheckinProjectPanel,
  private val extensionId: String
) : CheckinHandler() {
  override fun beforeCheckin(): ReturnResult {
    val project = panel.project
    val commit =
      JsonObject(
        mapOf<String, JsonValue>(Field.COMMIT_MESSAGE to panel.commitMessage.toJson()) + Projections.of(project)
      )
    val reason =
      ExtensionCall.ask(
        extensionId,
        METHOD,
        listOf(OfProject(project), commit),
        Waiting.edtBounded(VERDICT_TIMEOUT_MS),
        ValueKind.TEXT
      ) ?: return ReturnResult.COMMIT
    Messages.showErrorDialog(project, reason, TITLE)
    return ReturnResult.CANCEL
  }

  private companion object {
    const val METHOD = "beforeCheckin"
    const val TITLE = "Commit Blocked"
    const val VERDICT_TIMEOUT_MS = 2000L
  }
}
