package com.avi12.intellijsvelte.references

import com.intellij.openapi.editor.RangeMarker
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiManager
import com.intellij.psi.PsiReferenceBase

/** The element a link leads to: the file, or the largest element that lies inside the target's range. Needs read access. */
internal fun resolveTarget(
  project: Project,
  target: LinkTarget
): PsiElement? {
  val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return null
  val psiFile = PsiManager.getInstance(project).findFile(file) ?: return null
  if (target.isWholeFile) {
    return psiFile
  }
  val range = TextRange(target.start, target.end.coerceAtLeast(target.start))
  var element = psiFile.findElementAt(target.start) ?: return psiFile
  while (true) {
    val parent = element.parent
    val isParentInside = parent != null && parent !is PsiFile && range.contains(parent.textRange)
    if (!isParentInside) {
      return element
    }
    element = parent
  }
}

/**
 * A link of the app as a reference of the platform, from a stretch of [element]. It is soft (an unresolved one is
 * no error). Renaming the target rewrites the stretch when the app said the link can be renamed, and leaves the text
 * alone otherwise, as moving the target does: only the app knows how its links are spelled.
 */
internal class LinkReference(
  element: PsiElement,
  rangeInElement: TextRange,
  private val link: ReferenceLink
) : PsiReferenceBase<PsiElement>(element, rangeInElement, true) {
  // Tracks the stretch while the refactoring edits the text around it, other links of the same element included.
  private val marker: RangeMarker? =
    if (link.canRename) {
      element.containingFile.viewProvider.document
        ?.createRangeMarker(rangeInElement.shiftRight(element.textRange.startOffset))
    } else {
      null
    }

  override fun resolve(): PsiElement? = resolveTarget(element.project, link.target)

  override fun handleElementRename(newElementName: String): PsiElement {
    val range = marker?.takeIf { it.isValid } ?: return element
    val manager = PsiDocumentManager.getInstance(element.project)
    manager.doPostponedOperationsAndUnblockDocument(range.document)
    range.document.replaceString(range.startOffset, range.endOffset, newElementName)
    manager.commitDocument(range.document)
    return element
  }

  override fun bindToElement(element: PsiElement): PsiElement = this.element
}
