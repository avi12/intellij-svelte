package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.navigation.actions.GotoDeclarationHandler
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiElement

/**
 * Ctrl+click and Go to Declaration on one of the app's links, in a file of any language and on any text: this
 * does not depend on the element under the caret taking contributed references. Off the UI thread it waits a
 * moment for the app when the links of this version are not known yet; on it, it only looks at what is known.
 */
class HostGotoDeclarationHandler :
  GotoDeclarationHandler,
  HostExtension {
  override fun getGotoDeclarationTargets(
    sourceElement: PsiElement?,
    offset: Int,
    editor: Editor
  ): Array<PsiElement>? {
    val psiFile = sourceElement?.containingFile ?: return null
    val links = linksAt(psiFile, editor, offset, ReferenceRole.DECLARATION)
    return targetsOf(psiFile, links).takeIf { it.isNotEmpty() }
  }
}
