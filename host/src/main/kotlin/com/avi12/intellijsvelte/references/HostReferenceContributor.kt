package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.components.service
import com.intellij.openapi.util.TextRange
import com.intellij.patterns.PlatformPatterns
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiReference
import com.intellij.psi.PsiReferenceContributor
import com.intellij.psi.PsiReferenceProvider
import com.intellij.psi.PsiReferenceRegistrar
import com.intellij.util.ProcessingContext

/**
 * The app's links as references of the elements that take contributed ones (string literals, plain text, XML
 * attribute values and the like; which ones is each language's choice). It is asked often and anywhere, so it only
 * reads what the app already answered for this version of the document.
 */
class HostReferenceContributor :
  PsiReferenceContributor(),
  HostExtension {
  override fun registerReferenceProviders(registrar: PsiReferenceRegistrar) {
    registrar.registerReferenceProvider(PlatformPatterns.psiElement(), LinkReferenceProvider)
  }
}

private object LinkReferenceProvider :
  PsiReferenceProvider(),
  HostExtension {
  override fun getReferencesByElement(
    element: PsiElement,
    context: ProcessingContext
  ): Array<PsiReference> {
    val psiFile = element.containingFile ?: return PsiReference.EMPTY_ARRAY
    val file = psiFile.originalFile.virtualFile
    val document = psiFile.viewProvider.document
    val isCovered = file != null && LanguageKind.REFERENCES.covering(psiFile.project, file.path).isNotEmpty()
    val isUnsupported = !isCovered || document == null
    if (isUnsupported) {
      return PsiReference.EMPTY_ARRAY
    }
    val range = element.textRange
    return psiFile.project
      .service<ReferenceLinks>()
      .known(file, document)
      .filter { range.startOffset <= it.start && it.end <= range.endOffset }
      .map<ReferenceLink, PsiReference> { link ->
        LinkReference(element, TextRange(link.start, link.end).shiftLeft(range.startOffset), link)
      }.toTypedArray()
  }
}
