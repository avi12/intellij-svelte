package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.language.documents.HtmlDocumentationTarget
import com.intellij.codeInsight.lookup.LookupElement
import com.intellij.platform.backend.documentation.DocumentationTarget
import com.intellij.platform.backend.documentation.LookupElementDocumentationTargetProvider
import com.intellij.psi.PsiFile

/** The quick documentation of one of the app's suggestions, or of an IDE row it enriches: the HTML it came with. */
class CompletionDocumentationProvider : LookupElementDocumentationTargetProvider {
  override fun documentationTarget(
    psiFile: PsiFile,
    element: LookupElement,
    offset: Int
  ): DocumentationTarget? {
    val item =
      element.`as`(EnrichedLookupElement::class.java)?.item ?: element.`object` as? CompletionItem ?: return null
    return item.documentation?.let { HtmlDocumentationTarget(item.label, it) }
  }
}
