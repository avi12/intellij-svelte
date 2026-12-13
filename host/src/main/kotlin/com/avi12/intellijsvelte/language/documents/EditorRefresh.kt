package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.dev.lookup.hasOpenCompletionLookup
import com.avi12.intellijsvelte.dev.lookup.refreshOpenLookups
import com.avi12.intellijsvelte.inlays.InlayController
import com.avi12.intellijsvelte.insight.forgetCodeVision
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.process.onUiThread
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.codeInsight.folding.CodeFoldingManager
import com.intellij.codeInsight.hint.HintManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.ui.EditorNotifications

/**
 * Has everything the editors show of these kinds (of one [provider], when named) asked for again: what was kept for
 * them is stale from now on (the stamp of a cached answer carries the count), and the editors draw anew.
 */
internal fun askProvidersAgain(
  project: Project,
  kinds: List<LanguageKind> = LanguageKind.entries,
  provider: String? = null
) {
  kinds.forEach { it.refresh(provider) }
  project.service<InlayController>().refreshAll()
  DaemonCodeAnalyzer.getInstance(project).restart("the app refreshed its providers")
  EditorNotifications.getInstance(project).updateAllNotifications()
  foldAgain(project)
  forgetCodeVision(project)
  // A provider named is one whose data changed (a file it read): an open popup keeps what it shows and the next hover
  // asks anew, where a refresh of the whole kind is the code of a provider changing, which the popup must not outlive
  refreshOpenLookups()
  val isCodeChange = provider == null
  val isHoverClosing = LanguageKind.HOVER in kinds && isCodeChange
  if (isHoverClosing) {
    closeDocumentationPopups(project)
  }
}

/** A popup that is open shows what the old provider said, so it closes and the next pointer move asks anew. */
private fun closeDocumentationPopups(project: Project) {
  onUiThread(project) {
    // Hiding every hint would take an open completion list with it, and that one updates in place instead
    if (hasOpenCompletionLookup()) {
      return@onUiThread
    }
    HintManager.getInstance().hideAllHints()
  }
}

/** The folding pass keeps its result until the document changes, so each editor is told to run it anew. */
internal fun foldAgain(project: Project) {
  onUiThread(project) {
    val folding = CodeFoldingManager.getInstance(project)
    EditorFactory
      .getInstance()
      .allEditors
      .filter { it.project == project }
      .forEach(folding::scheduleAsyncFoldingUpdate)
  }
}

/**
 * The file a pass over [element] answers for, or null: not a fragment injected into another file, and of a file with
 * several syntax trees only the base language's, so each answer is shown once.
 */
internal fun coveredFileOf(element: PsiElement): VirtualFile? {
  val psiFile = element.containingFile ?: return null
  val viewProvider = psiFile.viewProvider
  val isBaseTree = viewProvider.getPsi(viewProvider.baseLanguage) === psiFile
  val isInjected = psiFile.context != null
  val isSkipped = !isBaseTree || isInjected
  return psiFile.originalFile.virtualFile.takeUnless { isSkipped }
}
