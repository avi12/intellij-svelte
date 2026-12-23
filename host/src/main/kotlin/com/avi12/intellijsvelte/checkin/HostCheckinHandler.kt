package com.avi12.intellijsvelte.checkin

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vcs.VcsException
import com.intellij.openapi.vcs.checkin.CheckinHandler
import com.intellij.openapi.vcs.checkin.CommitCheck
import com.intellij.openapi.vcs.checkin.CommitInfo
import com.intellij.openapi.vcs.checkin.CommitProblem
import com.intellij.openapi.vcs.checkin.TextCommitProblem
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.future.await

private const val HANDLERS_KEY = "checkinHandlers"

/** The check-in handlers of the build; read again when `dev` applies an edit, so one added or removed is seen at once. */
internal object CheckinHandlers {
  val specs by HostSettings.derived { ProviderSpec.parseAll(HostSettings.valueOf(HANDLERS_KEY)) }
}

/**
 * One commit's share of the app's check-in handlers. The checks run as a [CommitCheck], off the UI thread and
 * cancellable by the user; a problem is shown by the IDE, which lets the user commit anyway.
 */
internal class HostCheckinHandler(
  private val project: Project
) : CheckinHandler(),
  CommitCheck,
  HostExtension {
  private var checked: CheckinCommit? = null

  override fun getExecutionOrder(): CommitCheck.ExecutionOrder = CommitCheck.ExecutionOrder.LATE

  override fun isEnabled(): Boolean = CheckinHandlers.specs.isNotEmpty()

  override suspend fun runCheck(commitInfo: CommitInfo): CommitProblem? {
    val files =
      commitInfo.committedChanges.mapNotNull { (it.afterRevision ?: it.beforeRevision)?.file?.path }
    val commit = CheckinCommit(commitInfo.commitMessage, files)
    checked = commit
    val host = project.service<HostService>()
    host.ensureStarted()
    val problems = mutableListOf<String>()
    // The wait stays in this override: the user's Cancel ends it
    for (spec in CheckinHandlers.specs) {
      val request = commit.toRequest(spec.provider)
      val answer = runCatching { host.messenger.request(MessageType.BEFORE_CHECKIN, request).await() }
      problemOf(spec.provider, answer)?.let(problems::add)
    }
    return problems.takeIf { it.isNotEmpty() }?.let { TextCommitProblem(it.joinToString("\n")) }
  }

  override fun checkinSuccessful() = finished(isSuccessful = true)

  override fun checkinFailed(exception: List<VcsException>) = finished(isSuccessful = false)

  private fun problemOf(
    provider: String,
    answer: Result<JsonValue>
  ): String? {
    val failure = answer.exceptionOrNull()
    val isCancelled = failure is CancellationException
    if (isCancelled) {
      throw checkNotNull(failure)
    }
    return failure?.let { "The check '$provider' could not run: ${describeFailure(it)}" }
      ?: answer.getOrNull()?.member(Field.PROBLEM)?.stringOrNull()
  }

  private fun finished(isSuccessful: Boolean) {
    val commit = checked ?: return
    val messenger = project.service<HostService>().messenger
    CheckinHandlers.specs.forEach {
      val request = commit.toRequest(it.provider, Field.IS_SUCCESSFUL to isSuccessful.toJson())
      messenger.request(MessageType.CHECKIN_FINISHED, request)
    }
  }
}
