package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.PRODUCT_NAME
import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.formatting.service.AsyncDocumentFormattingService
import com.intellij.formatting.service.AsyncFormattingRequest
import com.intellij.formatting.service.FormattingService
import com.intellij.lang.ImportOptimizer
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiFile
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 20L
private const val SERVICE_NAME = PRODUCT_NAME

internal fun withLineFeeds(text: String): String = text.replace("\r\n", "\n").replace('\r', '\n')

private fun ProviderSpec.supports(feature: FormattingService.Feature): Boolean {
  val field =
    when (feature) {
      FormattingService.Feature.FORMAT_FRAGMENTS -> Field.FORMATS_SELECTION
      FormattingService.Feature.OPTIMIZE_IMPORTS -> Field.OPTIMIZES_IMPORTS
      else -> return false
    }
  return settings.member(field).booleanOrNull() == true
}

private fun specFor(
  project: Project,
  path: String
): ProviderSpec? = LanguageKind.FORMATTER.covering(project, path).firstOrNull()

private fun specFor(file: PsiFile): ProviderSpec? = specFor(file.project, file.coveredPath)

/** One Reformat Code: the app is asked without a thread waiting, and cancelling forgets its answer. */
private class HostFormattingTask(
  private val project: Project,
  private val request: AsyncFormattingRequest,
  private val spec: ProviderSpec,
  private val selection: TextRange?,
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
      val formatted = answer.stringOrNull()?.let(::withLineFeeds)
      request.onTextReady(formatted?.let(::placed) ?: request.documentText)
    }
  }

  private fun placed(formatted: String): String {
    val range = selection ?: return formatted
    return request.documentText.replaceRange(range.startOffset, range.endOffset, formatted)
  }

  override fun cancel(): Boolean {
    isCancelled = true
    pending?.cancel(true)
    return true
  }

  override fun isRunUnderProgress(): Boolean = true
}

/**
 * Reformat Code, on a file or a selection, and Optimize Imports in the files a formatter entrypoint covers, as the app
 * answers. What a formatter does is read at each action, so an edit of it applies at once.
 */
class HostFormattingService :
  AsyncDocumentFormattingService(),
  HostExtension {
  override fun getFeatures(): MutableSet<FormattingService.Feature> =
    mutableSetOf(FormattingService.Feature.FORMAT_FRAGMENTS, FormattingService.Feature.OPTIMIZE_IMPORTS)

  // A selection of a file whose formatter has no formatRange stays with the IDE's own formatter
  override fun canFormat(
    file: PsiFile,
    vararg features: FormattingService.Feature
  ): Boolean {
    val spec = specFor(file) ?: return false
    return features.all { spec.supports(it) }
  }

  override fun getImportOptimizers(file: PsiFile): MutableSet<ImportOptimizer> {
    val spec = specFor(file)?.takeIf { it.supports(FormattingService.Feature.OPTIMIZE_IMPORTS) }
    return spec?.let { mutableSetOf<ImportOptimizer>(HostImportOptimizer(it)) } ?: mutableSetOf()
  }

  override fun canFormat(file: PsiFile): Boolean = specFor(file) != null

  override fun getNotificationGroupId(): String = HostSettings.notificationGroup

  override fun getName(): String = SERVICE_NAME

  override fun createFormattingTask(request: AsyncFormattingRequest): FormattingTask? {
    val context = request.context
    val file = context.virtualFile ?: return null
    val project = context.project
    val spec = specFor(project, file.path) ?: return null
    val settings = context.codeStyleSettings
    val indent = settings.getIndentOptionsByFile(context.containingFile)
    val extras =
      mapOf(
        Field.TAB_WIDTH to indent.INDENT_SIZE.coerceAtLeast(1).toJson(),
        Field.USE_TABS to indent.USE_TAB_CHARACTER.toJson(),
        Field.PRINT_WIDTH to settings.getRightMargin(context.containingFile.language).coerceAtLeast(1).toJson()
      )
    val selection = request.formattingRanges.singleOrNull()?.takeIf { it.length < request.documentText.length }
    val isForeignSelection = selection != null && !spec.supports(FormattingService.Feature.FORMAT_FRAGMENTS)
    if (isForeignSelection) {
      return null
    }
    val action = selection?.let { FormatAction.SELECTION } ?: FormatAction.DOCUMENT
    val range =
      selection?.let {
        mapOf(Field.RANGE to jsonObject(Field.START to it.startOffset.toJson(), Field.END to it.endOffset.toJson()))
      }
    val version = FileDocumentManager.getInstance().getDocument(file)?.modificationStamp ?: 0L
    val snapshot = DocumentSnapshot(file.path, languageIdOf(file), request.documentText, version)
    val asked = extras + (Field.ACTION to action.wireName.toJson()) + range.orEmpty()
    return HostFormattingTask(project, request, spec, selection) { snapshot.toRequest(spec.provider, null, asked) }
  }
}
