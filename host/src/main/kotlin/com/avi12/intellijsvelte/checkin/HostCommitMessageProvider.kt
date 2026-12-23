package com.avi12.intellijsvelte.checkin

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vcs.changes.LocalChangeList
import com.intellij.openapi.vcs.changes.ui.CommitMessageProvider
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

/**
 * The message the commit dialog starts from, from the first check-in handler with a `commitMessage` that answers.
 * The platform may ask on the UI thread, so the wait there is short; a handler that is late leaves the message as it is.
 */
class HostCommitMessageProvider :
  CommitMessageProvider,
  HostExtension {
  override fun getCommitMessage(
    forChangelist: LocalChangeList,
    project: Project
  ): String? {
    val specs = CheckinHandlers.specs.filter { it.settings.member(Field.HAS_COMMIT_MESSAGE).booleanOrNull() == true }
    if (specs.isEmpty()) {
      return null
    }
    val files = forChangelist.changes.mapNotNull { (it.afterRevision ?: it.beforeRevision)?.file?.path }
    val answers =
      specs.map {
        NodeQuery.request(project, MessageType.COMMIT_MESSAGE, requestOf(it.provider, forChangelist.name, files))
      }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val waitMs =
      if (isOnUiThread) {
        UI_THREAD_WAIT_MS
      } else {
        WAIT_MS
      }
    val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(waitMs)
    return answers.firstNotNullOfOrNull { messageOf(it, deadline) }
  }

  private fun requestOf(
    provider: String,
    changeList: String,
    files: List<String>
  ): JsonValue =
    jsonObject(
      Field.PROVIDER to provider.toJson(),
      Field.CHANGE_LIST to changeList.toJson(),
      Field.FILES to JsonArray(files.map { it.toJson() })
    )

  private fun messageOf(
    answer: CompletableFuture<JsonValue>,
    deadline: Long
  ): String? {
    val leftNs = (deadline - System.nanoTime()).coerceAtLeast(0)
    return runCatching { answer.get(leftNs, TimeUnit.NANOSECONDS) }
      .getOrNull()
      ?.member(Field.MESSAGE)
      ?.stringOrNull()
      ?.takeIf { it.isNotBlank() }
  }

  private companion object {
    const val UI_THREAD_WAIT_MS = 500L
    const val WAIT_MS = 2000L
  }
}
