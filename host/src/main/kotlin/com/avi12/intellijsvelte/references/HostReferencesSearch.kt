package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.QueryExecutorBase
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiManager
import com.intellij.psi.PsiReference
import com.intellij.psi.search.searches.ReferencesSearch
import com.intellij.util.Processor

/**
 * Find usages of something the app's links lead to: every covered file of the search scope is asked about
 * ([CoveredLinks]), and a link counts when its target is the searched file or overlaps the searched element's name.
 * Each is reported on the smallest element that holds it, so Find Usages can group it by its usage type.
 */
class HostReferencesSearch :
  QueryExecutorBase<PsiReference, ReferencesSearch.SearchParameters>(false),
  HostExtension {
  override fun processQuery(
    parameters: ReferencesSearch.SearchParameters,
    consumer: Processor<in PsiReference>
  ) {
    if (LanguageKind.REFERENCES.providers.isEmpty()) {
      return
    }
    val project = parameters.project
    val place = CoveredLinks.read { SearchedPlace.of(parameters.elementToSearch) } ?: return
    val scope = CoveredLinks.read { parameters.effectiveSearchScope }
    CoveredLinks.forEach(project, scope, ReferenceRole.DECLARATION) { file, links ->
      val found = links.filter { place.isNamedBy(it.target) }
      found.isEmpty() || CoveredLinks.read { report(project, file, found, consumer) }
    }
  }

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
      .all { consumer.process(CoveredLinks.referenceOf(psiFile, it)) }
  }
}
