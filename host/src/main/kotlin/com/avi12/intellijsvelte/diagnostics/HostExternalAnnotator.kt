package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.codeInsight.daemon.HighlightDisplayKey
import com.intellij.codeInspection.ProblemHighlightType
import com.intellij.lang.annotation.AnnotationHolder
import com.intellij.lang.annotation.ExternalAnnotator
import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.profile.codeInspection.InspectionProjectProfileManager
import com.intellij.psi.PsiFile

/** A provider whose inspection is switched on for the file, with the level the user's profile gives it. */
internal class EnabledProvider(
  val spec: ProviderSpec,
  val key: HighlightDisplayKey,
  val level: HighlightSeverity,
  val options: JsonObject
)

/** What the first step copies for the second: the text, and the providers to ask about it. */
internal class DiagnosticsRequest(
  val project: Project,
  val snapshot: DocumentSnapshot,
  val providers: List<EnabledProvider>
)

/** What the second step found, and the version of the text it is about. */
internal class DiagnosticsResult(
  val version: Long,
  val found: List<Pair<EnabledProvider, List<Diagnostic>>>
)

/**
 * The app's problems, as the user edits. The platform runs the three steps: the first copies the text in a read
 * action, the second asks the app off the UI thread and is cancelled when the text changes again, the third draws.
 * Each provider is an inspection (see [HostInspection]), so the user's profile says whether it runs and at what level.
 */
internal class HostExternalAnnotator :
  ExternalAnnotator<DiagnosticsRequest, DiagnosticsResult>(),
  HostExtension {
  override fun collectInformation(
    file: PsiFile,
    editor: Editor,
    hasErrors: Boolean
  ): DiagnosticsRequest? = collectInformation(file)

  override fun collectInformation(file: PsiFile): DiagnosticsRequest? {
    val virtualFile = file.virtualFile ?: return null
    val specs = LanguageKind.DIAGNOSTICS.covering(file.project, virtualFile.path)
    // A file of several languages has one tree per language; the text is asked about once, for the main one
    val isMainTree = file.viewProvider.getPsi(file.viewProvider.baseLanguage) === file
    val document = file.viewProvider.document
    val isSkipped = specs.isEmpty() || !isMainTree || document == null
    if (isSkipped) {
      return null
    }
    val profile = InspectionProjectProfileManager.getInstance(file.project).currentProfile
    val enabled =
      specs.mapNotNull { spec ->
        val key = spec.shortName?.let(HighlightDisplayKey::find)?.takeIf { profile.isToolEnabled(it, file) }
        key?.let {
          val inspection = spec.shortName?.let { name -> profile.getUnwrappedTool(name, file) as? HostInspection }
          val options = inspection?.optionValues ?: JsonObject(LinkedHashMap())
          EnabledProvider(spec, it, profile.getErrorLevel(it, file).severity, options)
        }
      }
    return DiagnosticsRequest(file.project, DocumentSnapshot.of(virtualFile, document), enabled)
      .takeIf { enabled.isNotEmpty() }
  }

  override fun doAnnotate(request: DiagnosticsRequest): DiagnosticsResult {
    val service = request.project.service<DiagnosticsService>()
    val options = request.providers.associate { it.spec to it.options }
    val found = service.diagnose(request.snapshot, request.providers.map { it.spec }, TIMEOUT_MS, options)
    val kept =
      request.providers.map { provider ->
        val shortName = provider.spec.shortName.orEmpty()
        provider to
          found[provider.spec].orEmpty().filterNot {
            Suppression.isSuppressed(request.snapshot.text, it.start, shortName)
          }
      }
    return DiagnosticsResult(request.snapshot.version, kept)
  }

  override fun apply(
    file: PsiFile,
    result: DiagnosticsResult,
    holder: AnnotationHolder
  ) {
    val document = file.viewProvider.document ?: return
    val isOutdated = document.modificationStamp != result.version
    if (isOutdated) {
      return
    }
    for ((provider, diagnostics) in result.found) {
      for (diagnostic in diagnostics) {
        val severity = diagnostic.severity?.let(::highlightSeverityOf) ?: provider.level
        val range = visibleRange(diagnostic, document.textLength)
        val annotation = holder.newAnnotation(severity, diagnostic.message).range(range)
        diagnostic.tag?.let { annotation.highlightType(highlightTypeOf(it)) }
        relatedTooltip(diagnostic.message, diagnostic.related) { lineOf(it, file, document) }?.let(annotation::tooltip)
        annotation.problemGroup { provider.spec.shortName }
        diagnostic.fixes
          .filterNot { it.isFileWide }
          .fold(annotation) { builder, fix ->
            builder.newFix(TextEditFix(fix, result.version)).key(provider.key).registerFix()
          }.create()
      }
    }
    offerFileWideFixes(result, document.textLength, holder)
  }

  /** A fix for the whole file is an intention wherever the caret is: it sits on a silent annotation over all of it. */
  private fun offerFileWideFixes(
    result: DiagnosticsResult,
    textLength: Int,
    holder: AnnotationHolder
  ) {
    val fixes =
      result.found
        .flatMap { (provider, diagnostics) ->
          diagnostics.flatMap { it.fixes }.filter { it.isFileWide }.map {
            provider to
              it
          }
        }.distinctBy { (_, fix) -> fix }
    val hasNothingToOffer = fixes.isEmpty() || textLength == 0
    if (hasNothingToOffer) {
      return
    }
    fixes
      .fold(
        holder.newSilentAnnotation(HighlightSeverity.INFORMATION).range(TextRange(0, textLength))
      ) { builder, (provider, fix) ->
        builder.newFix(TextEditFix(fix, result.version)).key(provider.key).registerFix()
      }.create()
  }

  /** A problem at a point has nothing to underline, so it takes the character beside it. */
  private fun visibleRange(
    diagnostic: Diagnostic,
    textLength: Int
  ): TextRange {
    val isPoint = diagnostic.start == diagnostic.end
    return when {
      !isPoint -> TextRange(diagnostic.start, diagnostic.end)
      diagnostic.end < textLength -> TextRange(diagnostic.start, diagnostic.end + 1)
      else -> TextRange((diagnostic.start - 1).coerceAtLeast(0), diagnostic.end)
    }
  }

  /** The line of a related place, in the annotated document or in another file's document the IDE holds. */
  private fun lineOf(
    place: RelatedLocation,
    file: PsiFile,
    document: Document
  ): Int? {
    val isOwnFile = place.path == file.virtualFile?.path
    val held =
      if (isOwnFile) {
        document
      } else {
        LocalFileSystem.getInstance().findFileByPath(place.path)?.let {
          FileDocumentManager.getInstance().getCachedDocument(it)
        }
      }
    return held?.takeIf { place.start <= it.textLength }?.getLineNumber(place.start)
  }

  private companion object {
    const val TIMEOUT_MS = 5000L
  }
}

/** How a tagged problem is drawn: greyed out when unused, struck through when deprecated. */
internal fun highlightTypeOf(tag: DiagnosticTag): ProblemHighlightType =
  when (tag) {
    DiagnosticTag.UNUSED -> ProblemHighlightType.LIKE_UNUSED_SYMBOL
    DiagnosticTag.DEPRECATED -> ProblemHighlightType.LIKE_DEPRECATED
  }

internal fun highlightSeverityOf(severity: DiagnosticSeverity): HighlightSeverity =
  when (severity) {
    DiagnosticSeverity.ERROR -> HighlightSeverity.ERROR
    DiagnosticSeverity.WARNING -> HighlightSeverity.WARNING
    DiagnosticSeverity.WEAK_WARNING -> HighlightSeverity.WEAK_WARNING
    DiagnosticSeverity.INFORMATION -> HighlightSeverity.INFORMATION
  }
