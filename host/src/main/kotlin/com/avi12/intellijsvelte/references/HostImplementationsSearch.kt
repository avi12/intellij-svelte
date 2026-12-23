package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.QueryExecutorBase
import com.intellij.psi.PsiElement
import com.intellij.psi.search.searches.DefinitionsScopedSearch
import com.intellij.util.Processor

/**
 * Go to Implementation through the app's links: the IDE asks for the implementations of the element the text under
 * the caret leads to, so an `implementation` link counts where it covers the same text as a `declaration` link that
 * leads to that element, in any covered file of the search scope.
 */
class HostImplementationsSearch :
  QueryExecutorBase<PsiElement, DefinitionsScopedSearch.SearchParameters>(false),
  HostExtension {
  override fun processQuery(
    parameters: DefinitionsScopedSearch.SearchParameters,
    consumer: Processor<in PsiElement>
  ) {
    if (LanguageKind.REFERENCES.providers.isEmpty()) {
      return
    }
    val project = parameters.project
    val place = CoveredLinks.read { SearchedPlace.of(parameters.element) } ?: return
    val scope = CoveredLinks.read { parameters.scope }
    CoveredLinks.forEach(project, scope, null) { _, links ->
      val declarations = links.filter { it.role == ReferenceRole.DECLARATION && place.isNamedBy(it.target) }
      val implementations =
        links.filter { link ->
          link.role == ReferenceRole.IMPLEMENTATION && declarations.any { link.overlaps(it) }
        }
      val targets = CoveredLinks.read { implementations.mapNotNull { resolveTarget(project, it.target) } }
      targets.all { consumer.process(it) }
    }
  }
}
