package com.avi12.intellijsvelte.css

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.references.ReferenceLinks
import com.avi12.intellijsvelte.references.SearchedPlace
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.psi.PsiElement
import com.intellij.psi.css.CssSelectorSuffix
import com.intellij.psi.css.usages.CssClassOrIdReferenceBasedUsagesProvider

/**
 * Counts a link of the app that leads to a CSS class or id as a use of it, so the unused selector inspection leaves
 * the rule alone. It reads the file's offsets rather than the element's own references, which covers text that takes
 * none, such as the name in an attribute like `class:name`.
 */
class HostCssUsagesProvider :
  CssClassOrIdReferenceBasedUsagesProvider(),
  HostExtension {
  override fun acceptElement(candidate: PsiElement): Boolean {
    val psiFile = candidate.containingFile ?: return false
    val file = psiFile.originalFile.virtualFile ?: return false
    return LanguageKind.REFERENCES.covering(psiFile.project, file.path).isNotEmpty()
  }

  override fun isUsage(
    selectorSuffix: CssSelectorSuffix,
    candidate: PsiElement,
    offsetInCandidate: Int
  ): Boolean {
    if (!acceptElement(candidate)) {
      return false
    }
    val psiFile = candidate.containingFile
    val file = psiFile.originalFile.virtualFile
    val document = psiFile.viewProvider.document ?: return false
    val place = SearchedPlace.of(selectorSuffix) ?: return false
    val links = psiFile.project.service<ReferenceLinks>()
    val found =
      if (ApplicationManager.getApplication().isDispatchThread) {
        links.known(file, document)
      } else {
        // An inspection's read action is cancellable, and the wait gives up as soon as a write is waiting for it
        links.await(links.request(file, document), TIMEOUT_MILLISECONDS)
      }
    val offset = candidate.textRange.startOffset + offsetInCandidate
    return found.any { it.contains(offset) && place.isNamedBy(it.target) }
  }

  private companion object {
    const val TIMEOUT_MILLISECONDS = 3000L
  }
}
