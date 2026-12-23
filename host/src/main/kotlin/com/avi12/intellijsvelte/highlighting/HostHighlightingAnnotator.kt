package com.avi12.intellijsvelte.highlighting

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.lang.annotation.AnnotationHolder
import com.intellij.lang.annotation.ExternalAnnotator
import com.intellij.lang.annotation.HighlightSeverity
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiFile

/** What the first step copies for the second: the text, and the providers that paint it. */
internal class HighlightingRequest(
  val project: Project,
  val snapshot: DocumentSnapshot,
  val specs: List<ProviderSpec>
)

/** What the second step found, and the version of the text it is about. */
internal class HighlightingResult(
  val version: Long,
  val highlights: List<Highlight>
)

/**
 * The app's semantic highlighting, as the user edits: the platform copies the text in a read action, asks the app off
 * the UI thread (cancelled when the text changes again) and paints. Each stretch takes its style's color scheme key,
 * or the style's own look while the user has not recolored the key (see [ownLookOf]).
 */
internal class HostHighlightingAnnotator :
  ExternalAnnotator<HighlightingRequest, HighlightingResult>(),
  HostExtension {
  override fun collectInformation(
    file: PsiFile,
    editor: Editor,
    hasErrors: Boolean
  ): HighlightingRequest? = collectInformation(file)

  override fun collectInformation(file: PsiFile): HighlightingRequest? {
    val virtualFile = file.virtualFile ?: return null
    val specs = LanguageKind.HIGHLIGHTING.covering(file.project, virtualFile.path)
    // A file of several languages has one tree per language; the text is painted once, for the main one
    val isMainTree = file.viewProvider.getPsi(file.viewProvider.baseLanguage) === file
    val document = file.viewProvider.document
    val isSkipped = specs.isEmpty() || !isMainTree || document == null
    if (isSkipped) {
      return null
    }
    return HighlightingRequest(file.project, DocumentSnapshot.of(virtualFile, document), specs)
  }

  override fun doAnnotate(request: HighlightingRequest): HighlightingResult {
    val snapshot = request.snapshot
    val asked = request.specs.map { it to NodeQuery.ask(request.project, LanguageKind.HIGHLIGHTING, it, snapshot) }
    val deadline = System.currentTimeMillis() + TIMEOUT_MS
    val highlights =
      asked.flatMap { (spec, answer) ->
        val found = NodeQuery.await(answer, (deadline - System.currentTimeMillis()).coerceAtLeast(0))
        found?.let { parseHighlights(it, HighlightStyle.parseAll(spec.settings), snapshot.text.length) }.orEmpty()
      }
    return HighlightingResult(snapshot.version, highlights)
  }

  override fun apply(
    file: PsiFile,
    result: HighlightingResult,
    holder: AnnotationHolder
  ) {
    val document = file.viewProvider.document ?: return
    val isOutdated = document.modificationStamp != result.version
    if (isOutdated) {
      return
    }
    val scheme = EditorColorsManager.getInstance().globalScheme
    for (highlight in result.highlights) {
      val annotation =
        holder.newSilentAnnotation(HighlightSeverity.INFORMATION).range(TextRange(highlight.start, highlight.end))
      val ownLook = ownLookOf(highlight.style, scheme)
      val isPlatformStyle = ownLook == null
      val painted =
        if (isPlatformStyle) {
          annotation.textAttributes(keyOf(highlight.style))
        } else {
          annotation.enforcedTextAttributes(ownLook)
        }
      painted.create()
    }
  }

  private companion object {
    const val TIMEOUT_MS = 3000L
  }
}
