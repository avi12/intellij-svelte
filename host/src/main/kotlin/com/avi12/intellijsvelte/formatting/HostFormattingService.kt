package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.DocumentSnapshot
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.NodeQuery
import com.avi12.intellijsvelte.language.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.formatting.service.AsyncDocumentFormattingService
import com.intellij.formatting.service.AsyncFormattingRequest
import com.intellij.formatting.service.FormattingService
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 20L
private const val SERVICE_NAME = "intellij-svelte"

private fun specFor(
  project: Project,
  fileName: String
): ProviderSpec? = LanguageKind.FORMATTER.covering(project, fileName).firstOrNull()

/** One Reformat Code: the app is asked without a thread waiting, and cancelling forgets its answer. */
private class HostFormattingTask(
  private val project: Project,
  private val request: AsyncFormattingRequest,
  private val spec: ProviderSpec,
  private val message: () -> JsonValue
) : AsyncDocumentFormattingService.FormattingTask {
  @Volatile private var pending: CompletableFuture<*>? = null

  @Volatile private var isCancelled = false

  override fun run() {
    val asked =
      NodeQuery
        .request(project, MessageType.FORMAT_DOCUMENT, message())
        .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
    pending = asked
    asked.whenComplete { answer, failure ->
      if (isCancelled) {
        return@whenComplete
      }
      val isFailed = failure != null
      if (isFailed) {
        val name = spec.settings.member(Field.NAME).stringOrNull() ?: spec.provider
        request.onError(SERVICE_NAME, "The formatter $name did not answer")
        return@whenComplete
      }
      val formatted = answer.stringOrNull()?.replace("\r\n", "\n")?.replace('\r', '\n')
      request.onTextReady(formatted ?: request.documentText)
    }
  }

  override fun cancel(): Boolean {
    isCancelled = true
    pending?.cancel(true)
    return true
  }

  override fun isRunUnderProgress(): Boolean = true
}

/** Reformat Code in the files a formatter entrypoint covers: the whole file, as the app returns it. */
class HostFormattingService : AsyncDocumentFormattingService() {
  override fun getFeatures(): MutableSet<FormattingService.Feature> = mutableSetOf()

  override fun canFormat(file: PsiFile): Boolean = specFor(file.project, file.name) != null

  override fun getNotificationGroupId(): String = HostSettings.notificationGroup

  override fun getName(): String = SERVICE_NAME

  override fun createFormattingTask(request: AsyncFormattingRequest): FormattingTask? {
    val context = request.context
    val file = context.virtualFile ?: return null
    val project = context.project
    val spec = specFor(project, file.name) ?: return null
    val settings = context.codeStyleSettings
    val indent = settings.getIndentOptionsByFile(context.containingFile)
    val extras =
      mapOf(
        Field.TAB_WIDTH to indent.INDENT_SIZE.coerceAtLeast(1).toJson(),
        Field.USE_TABS to indent.USE_TAB_CHARACTER.toJson(),
        Field.PRINT_WIDTH to settings.getRightMargin(context.containingFile.language).coerceAtLeast(1).toJson()
      )
    val version = FileDocumentManager.getInstance().getDocument(file)?.modificationStamp ?: 0L
    val snapshot = DocumentSnapshot(file.path, languageIdOf(file), request.documentText, version)
    return HostFormattingTask(project, request, spec) { snapshot.toRequest(spec.provider, null, extras) }
  }
}
