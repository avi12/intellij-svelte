package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.navigation.actions.TypeDeclarationPlaceAwareProvider
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiElement

/**
 * Go to Type Declaration on a `typeDeclaration` link of the app. The IDE asks only where the caret is on something
 * that leads somewhere, so the text also needs a `declaration` link, as a language server answers both.
 */
class HostTypeDeclarationProvider :
  TypeDeclarationPlaceAwareProvider,
  HostExtension {
  override fun getSymbolTypeDeclarations(symbol: PsiElement): Array<PsiElement>? = null

  override fun getSymbolTypeDeclarations(
    symbol: PsiElement,
    editor: Editor?,
    offset: Int
  ): Array<PsiElement>? {
    editor ?: return null
    // The symbol is where the text leads, often in another file: the links are those of the editor's file
    val psiFile = PsiDocumentManager.getInstance(symbol.project).getPsiFile(editor.document) ?: return null
    val links = linksAt(psiFile, editor, offset, ReferenceRole.TYPE_DECLARATION)
    return targetsOf(psiFile, links).takeIf { it.isNotEmpty() }
  }
}
