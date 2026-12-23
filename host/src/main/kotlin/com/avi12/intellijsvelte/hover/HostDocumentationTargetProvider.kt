package com.avi12.intellijsvelte.hover

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.HtmlDocumentationTarget
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.intellij.platform.backend.documentation.DocumentationTarget
import com.intellij.platform.backend.documentation.DocumentationTargetProvider
import com.intellij.psi.PsiFile

/**
 * The app's documentation for a place in a file, for the pointer resting on it and for quick documentation at the
 * caret. The platform asks off the UI thread, in a read action a pending write cancels, so this waits for the app
 * there (checking for that cancel) and offers a target only when a provider has something to say: a place the app
 * knows nothing about shows no empty popup.
 */
class HostDocumentationTargetProvider :
  DocumentationTargetProvider,
  HostExtension {
  override fun documentationTargets(
    file: PsiFile,
    offset: Int
  ): List<DocumentationTarget> {
    val virtualFile = file.originalFile.virtualFile ?: return emptyList()
    val specs = LanguageKind.HOVER.covering(file.project, virtualFile.path)
    val document = file.viewProvider.document
    val isUnanswerable = specs.isEmpty() || document == null
    if (isUnanswerable) {
      return emptyList()
    }
    val snapshot = DocumentSnapshot.of(virtualFile, document)
    val place = offset.coerceIn(0, snapshot.text.length)
    val asked = specs.map { NodeQuery.ask(file.project, LanguageKind.HOVER, it, snapshot, place) }
    val deadline = System.currentTimeMillis() + TIMEOUT_MS
    val sections =
      asked.mapNotNull { answer ->
        val hover = NodeQuery.await(answer, (deadline - System.currentTimeMillis()).coerceAtLeast(0))
        hover?.let { sectionOf(it, snapshot.text) }
      }
    return HoverSections.merge(sections)?.let { listOf(HtmlDocumentationTarget(it.title, it.html)) }.orEmpty()
  }

  private fun sectionOf(
    hover: JsonValue,
    text: String
  ): HoverSection? {
    val html = hover.member(Field.HTML).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
    val start = hover.member(Field.START).intOrNull() ?: 0
    val end = hover.member(Field.END).intOrNull() ?: 0
    val isInside = start in 0..end && end <= text.length
    val title = text.takeIf { isInside }?.substring(start, end)?.take(TITLE_LENGTH)
    return HoverSection(title?.takeIf { it.isNotBlank() } ?: DEFAULT_TITLE, html)
  }

  private companion object {
    const val TIMEOUT_MS = 1000L
    const val TITLE_LENGTH = 60
    const val DEFAULT_TITLE = "Documentation"
  }
}
