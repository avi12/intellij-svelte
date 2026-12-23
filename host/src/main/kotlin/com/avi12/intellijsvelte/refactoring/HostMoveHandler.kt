package com.avi12.intellijsvelte.refactoring

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiReference
import com.intellij.refactoring.move.MoveHandlerDelegate

/** Move (F6) in the editors of the files a refactoring entrypoint with `move` covers. */
class HostMoveHandler :
  MoveHandlerDelegate(),
  HostExtension {
  override fun canMove(dataContext: DataContext): Boolean {
    val project = CommonDataKeys.PROJECT.getData(dataContext) ?: return false
    val editor = CommonDataKeys.EDITOR.getData(dataContext) ?: return false
    val file = CommonDataKeys.VIRTUAL_FILE.getData(dataContext) ?: return false
    val isOfEditor = editor.project == project
    return isOfEditor && refactoringFor(project, file, RefactoringAction.MOVE) != null
  }

  override fun tryToMove(
    element: PsiElement,
    project: Project,
    dataContext: DataContext?,
    reference: PsiReference?,
    editor: Editor?
  ): Boolean {
    val isMine = editor != null && dataContext != null && canMove(dataContext)
    if (!isMine) {
      return false
    }
    refactor(project, checkNotNull(editor), RefactoringAction.MOVE)
    return true
  }
}
