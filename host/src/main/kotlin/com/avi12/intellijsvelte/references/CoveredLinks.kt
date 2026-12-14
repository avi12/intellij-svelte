package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.ReadAction
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.roots.ProjectFileIndex
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.psi.search.LocalSearchScope
import com.intellij.psi.search.SearchScope
import com.intellij.psi.util.PsiTreeUtil

/**
 * The links of every file of a search scope that a references provider covers. The links are text ranges with no
 * index behind them, so each such file is asked about; answers are kept per document version, so only the first
 * search and changed files cost a round trip. Off the UI thread.
 */
internal object CoveredLinks {
  private const val TIMEOUT_MS = 3000L

  /** Visits each covered file that has links of [role] (every role when null) until [visit] answers false. */
  fun forEach(
    project: Project,
    scope: SearchScope,
    role: ReferenceRole?,
    visit: (VirtualFile, List<ReferenceLink>) -> Boolean
  ) {
    val links = project.service<ReferenceLinks>()
    for (file in filesIn(project, scope)) {
      ProgressManager.checkCanceled()
      val asked = read { documentOf(file)?.let { links.request(file, it) } } ?: continue
      val found = links.await(asked, TIMEOUT_MS, role)
      val shouldContinue = found.isEmpty() || visit(file, found)
      if (!shouldContinue) {
        return
      }
    }
  }

  fun <Result> read(action: () -> Result): Result = ReadAction.computeBlocking<Result, RuntimeException>(action)

  /** The smallest element of [psiFile] holding the whole link, so the platform tells links apart. Needs read access. */
  fun holderOf(
    psiFile: PsiFile,
    link: ReferenceLink
  ): PsiElement {
    val first = psiFile.findElementAt(link.start) ?: return psiFile
    val last = psiFile.findElementAt((link.end - 1).coerceAtLeast(link.start)) ?: return psiFile
    return PsiTreeUtil.findCommonParent(first, last) ?: psiFile
  }

  /** The link as a reference of its [holderOf] element. Needs read access. */
  fun referenceOf(
    psiFile: PsiFile,
    link: ReferenceLink
  ): LinkReference {
    val holder = holderOf(psiFile, link)
    val range = TextRange(link.start, link.end).shiftLeft(holder.textRange.startOffset)
    return LinkReference(holder, range, link)
  }

  private fun filesIn(
    project: Project,
    scope: SearchScope
  ): List<VirtualFile> {
    fun isCovered(file: VirtualFile) =
      !file.isDirectory && LanguageKind.REFERENCES.covering(project, file.path).isNotEmpty()
    return when (scope) {
      is LocalSearchScope -> scope.virtualFiles.filter(::isCovered)
      is GlobalSearchScope -> contentFiles(project) { isCovered(it) && read { scope.contains(it) } }
      else -> emptyList()
    }
  }

  private fun contentFiles(
    project: Project,
    isWanted: (VirtualFile) -> Boolean
  ): List<VirtualFile> {
    val files = mutableListOf<VirtualFile>()
    ProjectFileIndex.getInstance(project).iterateContent { file ->
      if (isWanted(file)) {
        files += file
      }
      true
    }
    return files
  }

  private fun documentOf(file: VirtualFile) =
    file.takeIf { it.isValid }?.let(FileDocumentManager.getInstance()::getDocument)
}
