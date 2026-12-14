package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile

private const val TIMEOUT_MS = 500L

/**
 * The links of one [role] that cover [offset] of the editor's file, for a navigation from the caret. On the UI thread
 * it only looks at what is known for this version (and asks for the rest); off it, it waits a moment for the app.
 * Empty when no references provider covers the file. Needs read access.
 */
internal fun linksAt(
  psiFile: PsiFile,
  editor: Editor,
  offset: Int,
  role: ReferenceRole
): List<ReferenceLink> {
  val file = psiFile.originalFile.virtualFile ?: return emptyList()
  if (LanguageKind.REFERENCES.covering(psiFile.project, file.path).isEmpty()) {
    return emptyList()
  }
  val links = psiFile.project.service<ReferenceLinks>()
  val known =
    if (ApplicationManager.getApplication().isDispatchThread) {
      links.known(file, editor.document, role)
    } else {
      links.await(links.request(file, editor.document), TIMEOUT_MS, role)
    }
  return known.filter { it.contains(offset) }
}

/** The elements the links lead to, those that still exist. Needs read access. */
internal fun targetsOf(
  psiFile: PsiFile,
  links: List<ReferenceLink>
): Array<PsiElement> = links.mapNotNull { resolveTarget(psiFile.project, it.target) }.distinct().toTypedArray()
