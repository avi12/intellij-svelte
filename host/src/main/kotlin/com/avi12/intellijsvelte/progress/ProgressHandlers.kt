package com.avi12.intellijsvelte.progress

import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.progress.ProcessCanceledException
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.progress.Task
import com.intellij.openapi.progress.util.ProgressIndicatorUtils
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

internal fun progressHandlers(context: IdeContext): Map<String, IdeHandler> {
  val progress =
    context.state.keep {
      ProgressHandlers(context.project, context.send).also { Disposer.register(context.parent, it::endAll) }
    }
  return progress.handlers()
}

/**
 * One progress the app started: a platform task that waits on the IDE's own thread until the app ends it, shows what
 * the app reports, and tells the app when the user cancels. Updating an indicator is allowed from any thread.
 */
private class RunningProgress(
  val title: String
) {
  private val ended = CompletableFuture<Unit>()

  @Volatile private var indicator: ProgressIndicator? = null

  @Volatile private var latest = ProgressReport()

  fun report(change: ProgressReport) {
    latest = latest.mergedWith(change)
    indicator?.let(::show)
  }

  fun end() {
    ended.complete(Unit)
  }

  /** Waits for the app to end the work; the platform's own wait throws when the user cancels, which passes through. */
  fun awaitEnd(shownBy: ProgressIndicator) {
    indicator = shownBy
    shownBy.isIndeterminate = true
    show(shownBy)
    ProgressIndicatorUtils.awaitWithCheckCanceled(ended)
  }

  private fun show(target: ProgressIndicator) {
    val state = latest
    state.fraction?.let {
      target.isIndeterminate = false
      target.fraction = it
    }
    state.message?.let { target.text = it }
  }
}

/** The platform's progress tasks: a background one lives in the status bar, a modal one blocks the IDE. */
private class ProgressHandlers(
  private val project: Project,
  private val send: HostSender
) {
  private val running = ConcurrentHashMap<Int, RunningProgress>()

  fun handlers(): Map<String, IdeHandler> =
    mapOf(
      MessageType.START_PROGRESS to { data -> start(data) },
      MessageType.REPORT_PROGRESS to { data -> report(data) },
      MessageType.END_PROGRESS to { data -> end(data) }
    )

  fun endAll() {
    running.values.forEach(RunningProgress::end)
    running.clear()
  }

  private fun start(data: JsonValue): JsonValue {
    val progressId = data.requireInt(Field.PROGRESS_ID)
    val progress = RunningProgress(data.requireString(Field.TITLE))
    running[progressId] = progress
    val isCancellable = data.member(Field.IS_CANCELLABLE).booleanOrNull() ?: false
    val body = { indicator: ProgressIndicator -> wait(progressId, progress, indicator) }
    val isModal = ProgressPlace.from(data.member(Field.LOCATION).stringOrNull()) == ProgressPlace.MODAL
    val task =
      if (isModal) {
        modalTask(progress.title, isCancellable, body)
      } else {
        backgroundTask(progress.title, isCancellable, body)
      }
    // Started later, not here: a modal task blocks its caller, and the app is waiting for this answer
    ApplicationManager.getApplication().invokeLater({ ProgressManager.getInstance().run(task) }, project.disposed)
    return JsonNull
  }

  private fun modalTask(
    title: String,
    isCancellable: Boolean,
    body: (ProgressIndicator) -> Unit
  ): Task =
    object : Task.Modal(project, title, isCancellable) {
      override fun run(indicator: ProgressIndicator) = body(indicator)
    }

  private fun backgroundTask(
    title: String,
    isCancellable: Boolean,
    body: (ProgressIndicator) -> Unit
  ): Task =
    object : Task.Backgroundable(project, title, isCancellable) {
      override fun run(indicator: ProgressIndicator) = body(indicator)
    }

  private fun wait(
    progressId: Int,
    progress: RunningProgress,
    indicator: ProgressIndicator
  ) {
    try {
      progress.awaitEnd(indicator)
    } catch (cancelled: ProcessCanceledException) {
      running.remove(progressId)
      send(MessageType.PROGRESS_CANCELLED, jsonObject(Field.PROGRESS_ID to progressId.toJson()))
      throw cancelled
    }
  }

  // A report that arrives after a cancel or an end is not an error: the app may not have heard yet
  private fun report(data: JsonValue): JsonValue {
    running[data.requireInt(Field.PROGRESS_ID)]?.report(ProgressReport.from(data))
    return JsonNull
  }

  private fun end(data: JsonValue): JsonValue {
    val progress = running.remove(data.requireInt(Field.PROGRESS_ID)) ?: return JsonNull
    progress.end()
    data.member(Field.NOTICE).stringOrNull()?.let { notice ->
      val group = HostSettings.notificationGroup
      Notification(group, progress.title, notice, NotificationType.INFORMATION).notify(project)
    }
    return JsonNull
  }
}
