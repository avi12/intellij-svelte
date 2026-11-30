package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.QueryExecutorBase
import com.intellij.openapi.application.ReadAction
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.roots.ProjectFileIndex
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiManager
import com.intellij.psi.PsiReference
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.psi.search.LocalSearchScope
import com.intellij.psi.search.SearchScope
import com.intellij.psi.search.searches.ReferencesSearch
import com.intellij.util.Processor

/**
 * Find usages of something the app's links lead to. The links are text ranges with no index behind them, so every
 * file in the search scope that a references provider covers is asked about (answers are kept per document
 * version, so only the first search and changed files cost a round trip), and a link counts when its target is
 * the searched file or overlaps the searched element's name.
 */
class HostReferencesSearch : QueryExecutorBase<PsiReference, ReferencesSearch.SearchParameters>(false) {
  override fun processQuery(
    parameters: ReferencesSearch.SearchParameters,
    consumer: Processor<in PsiReference>
  ) {
    if (LanguageKind.REFERENCES.providers.isEmpty()) {
      return
    }
    val project = parameters.project
    val place = read { SearchedPlace.of(parameters.elementToSearch) } ?: return
    val scope = read { parameters.effectiveSearchScope }
    for (file in filesIn(project, scope)) {
      ProgressManager.checkCanceled()
      val links = project.service<ReferenceLinks>()
      val asked = read { documentOf(file)?.let { links.request(file, it) } } ?: continue
      val found = links.await(asked, TIMEOUT_MS).filter { place.isNamedBy(it.target) }
      val shouldContinue = found.isEmpty() || read { report(project, file, found, consumer) }
      if (!shouldContinue) {
        return
      }
    }
  }

  private fun <Result> read(action: () -> Result): Result = ReadAction.computeBlocking<Result, RuntimeException>(action)

  private fun filesIn(
    project: Project,
    scope: SearchScope
  ): List<VirtualFile> {
    fun isCovered(file: VirtualFile) =
      !file.isDirectory && LanguageKind.REFERENCES.covering(project, file.name).isNotEmpty()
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

  /** Reports the links of one file; false once the consumer wants no more. In a read action. */
  private fun report(
    project: Project,
    file: VirtualFile,
    links: List<ReferenceLink>,
    consumer: Processor<in PsiReference>
  ): Boolean {
    val psiFile = file.takeIf { it.isValid }?.let(PsiManager.getInstance(project)::findFile) ?: return true
    val length = psiFile.textLength
    return links
      .filter { it.end <= length }
      .all { consumer.process(LinkReference(psiFile, TextRange(it.start, it.end), it)) }
  }

  private companion object {
    const val TIMEOUT_MS = 3000L
  }
}
