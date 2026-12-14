package com.avi12.intellijsvelte.errors

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.ide.DataManager
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.application.ApplicationInfo
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.diagnostic.ErrorReportSubmitter
import com.intellij.openapi.diagnostic.IdeaLoggingEvent
import com.intellij.openapi.diagnostic.SubmittedReportInfo
import com.intellij.openapi.progress.ProcessCanceledException
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.progress.Task
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.ui.Messages
import com.intellij.util.Consumer
import java.awt.Component
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/** The plugin's reporter settings; read again when `dev` applies an edit. */
private object Reporter {
  private const val SETTINGS_KEY = "errorReporter"

  val settings by HostSettings.derived { ReporterSettings.parse(HostSettings.valueOf(SETTINGS_KEY)) }
}

/**
 * The IDE's report button for errors of this plugin: each error is sent to the app's `submit` in the background with
 * progress, and what it returns becomes the link the error list shows. It needs an open project, whose app sends it.
 */
class HostErrorReportSubmitter : ErrorReportSubmitter() {
  override fun getReportActionText(): String =
    Reporter.settings.title ?: "Report to ${pluginDescriptor?.name ?: DEFAULT_RECEIVER}"

  override fun getPrivacyNoticeText(): String? = Reporter.settings.privacyNotice

  override fun submit(
    events: Array<out IdeaLoggingEvent>,
    additionalInfo: String?,
    parentComponent: Component,
    consumer: Consumer<in SubmittedReportInfo>
  ): Boolean {
    val project = projectOf(parentComponent) ?: return false
    val reports = events.map { reportOf(it, additionalInfo) }
    object : Task.Backgroundable(project, TITLE, true) {
      override fun run(indicator: ProgressIndicator) {
        val answers = reports.map { NodeQuery.request(project, MessageType.SUBMIT_ERROR_REPORT, it.toRequest()) }
        val submitted = runCatching { answers.map { SubmittedReport.of(awaitAnswer(it, indicator)) } }
        val failure = submitted.exceptionOrNull()
        if (failure is ProcessCanceledException) {
          throw failure
        }
        ApplicationManager.getApplication().invokeLater {
          submitted.fold(
            onSuccess = { consumer.consume(infoOf(it.lastOrNull())) },
            onFailure = {
              Messages.showErrorDialog(parentComponent, describeFailure(it.cause ?: it), TITLE)
              consumer.consume(SubmittedReportInfo(SubmittedReportInfo.SubmissionStatus.FAILED))
            }
          )
        }
      }
    }.queue()
    return true
  }

  // Cancelling the progress ends the wait; the app may still send the report
  private fun awaitAnswer(
    answer: CompletableFuture<JsonValue>,
    indicator: ProgressIndicator
  ): JsonValue {
    while (true) {
      indicator.checkCanceled()
      runCatching { answer.get(POLL_MS, TimeUnit.MILLISECONDS) }
        .onSuccess { return it }
        .onFailure {
          if (it !is TimeoutException) {
            throw it
          }
        }
    }
  }

  private fun projectOf(component: Component): Project? =
    CommonDataKeys.PROJECT.getData(DataManager.getInstance().getDataContext(component))
      ?: ProjectManager.getInstance().openProjects.firstOrNull()

  private fun reportOf(
    event: IdeaLoggingEvent,
    comment: String?
  ) = ErrorReport(
    message = event.message.orEmpty(),
    stack = event.throwableText,
    comment = comment.orEmpty(),
    pluginVersion = pluginDescriptor?.version.orEmpty(),
    ideVersion = ApplicationInfo.getInstance().let { "${it.fullApplicationName} (${it.build.asString()})" }
  )

  private fun infoOf(report: SubmittedReport?) =
    SubmittedReportInfo(report?.url, report?.message, SubmittedReportInfo.SubmissionStatus.NEW_ISSUE)

  private companion object {
    const val TITLE = "Sending the error report"
    const val DEFAULT_RECEIVER = "Author"
    const val POLL_MS = 100L
  }
}
