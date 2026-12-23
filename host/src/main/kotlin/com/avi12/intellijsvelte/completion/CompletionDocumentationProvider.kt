package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.completion.keywords.KeywordPage
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.documents.HtmlDocumentationTarget
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.platform.backend.documentation.DocumentationTarget
import com.intellij.platform.backend.documentation.LookupElementDocumentationTargetProvider
import com.intellij.psi.PsiFile

/**
 * The quick documentation of one of the app's suggestions, of an IDE row it enriches (the HTML it came with, else
 * the keyword's page), or of an IDE row of a CSS keyword (the framework's page of it).
 */
class CompletionDocumentationProvider :
  LookupElementDocumentationTargetProvider,
  HostExtension {
  override fun documentationTarget(
    psiFile: PsiFile,
    element: LookupElement,
    offset: Int
  ): DocumentationTarget? {
    element.`as`(EnrichedLookupElement::class.java)?.let { return enrichedTarget(it) }
    return when (val found = element.`object`) {
      is CompletionItem -> found.documentation?.let { HtmlDocumentationTarget(found.label, it) }
      is KeywordPage -> HtmlDocumentationTarget(found.title, found.html)
      else -> null
    }
  }

  private fun enrichedTarget(row: EnrichedLookupElement): DocumentationTarget? {
    val own = row.item.documentation
    val table = row.keyword
    val html =
      when {
        own == null -> table?.html
        table == null || own.contains(table.url) -> own
        else -> own + table.link
      } ?: return null
    return HtmlDocumentationTarget(row.item.label, html)
  }
}
