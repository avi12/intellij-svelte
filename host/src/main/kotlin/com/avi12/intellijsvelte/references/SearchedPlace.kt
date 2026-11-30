package com.avi12.intellijsvelte.references

import com.intellij.openapi.util.TextRange
import com.intellij.openapi.util.io.FileUtil
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiNameIdentifierOwner

/** What is searched for, as the app's links can name it: a file, and the stretch of it the element's name takes. */
internal class SearchedPlace(
  private val path: String,
  private val isFile: Boolean,
  private val range: TextRange
) {
  fun isNamedBy(target: LinkTarget): Boolean {
    val isSameFile = FileUtil.pathsEqual(path, target.path)
    val isSameKind = target.isWholeFile == isFile
    val isSamePlace = isFile || range.intersects(target.start, target.end)
    return isSameFile && isSameKind && isSamePlace
  }

  companion object {
    /** The place of an element, or null when it is in no file. Needs read access. */
    fun of(element: PsiElement): SearchedPlace? {
      if (!element.isValid) {
        return null
      }
      val file = (element as? PsiFile ?: element.containingFile)?.originalFile?.virtualFile ?: return null
      val name = (element as? PsiNameIdentifierOwner)?.nameIdentifier ?: element
      return SearchedPlace(file.path, element is PsiFile, name.textRange ?: TextRange.EMPTY_RANGE)
    }
  }
}
