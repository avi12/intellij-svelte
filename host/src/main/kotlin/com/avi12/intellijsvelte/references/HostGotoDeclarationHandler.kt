package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.codeInsight.navigation.actions.GotoDeclarationHandler
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiElement

/**
 * Ctrl+click and Go to Declaration on one of the app's links, in a file of any language and on any text: this
 * does not depend on the element under the caret taking contributed references. Off the UI thread it waits a
 * moment for the app when the links of this version are not known yet; on it, it only looks at what is known.
 */
class HostGotoDeclarationHandler : GotoDeclarationHandler {
  override fun getGotoDeclarationTargets(
    sourceElement: PsiElement?,
    offset: Int,
    editor: Editor
  ): Array<PsiElement>? {
    val psiFile = sourceElement?.containingFile ?: return null
    val file = psiFile.originalFile.virtualFile ?: return null
    if (LanguageKind.REFERENCES.covering(psiFile.project, file.name).isEmpty()) {
      return null
    }
    val links = psiFile.project.service<ReferenceLinks>()
    val known =
      if (ApplicationManager.getApplication().isDispatchThread) {
        links.known(file, editor.document)
      } else {
        links.await(links.request(file, editor.document), TIMEOUT_MS)
      }
    val targets = known.filter { it.contains(offset) }.mapNotNull { resolveTarget(psiFile.project, it.target) }
    return targets.toTypedArray().takeIf { it.isNotEmpty() }
  }

  private companion object {
    const val TIMEOUT_MS = 500L
  }
}
