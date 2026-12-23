package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.JoinLinesHandlerDelegate
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.EditorFactory
import com.intellij.psi.PsiFile

/** Lets the IDE join the lines, then asks the providers' `joinLines` with the caret where they met. */
class HostJoinLinesHandler :
  JoinLinesHandlerDelegate,
  HostExtension {
  override fun tryJoinLines(
    document: Document,
    file: PsiFile,
    start: Int,
    end: Int
  ): Int {
    val project = file.project
    val editor = EditorFactory.getInstance().getEditors(document, project).firstOrNull()
    val hasEditor = editor != null
    if (hasEditor) {
      project.service<EditorActionRequests>().after(editor, file, EditorHook.JOIN_LINES)
    }
    return JoinLinesHandlerDelegate.CANNOT_JOIN
  }
}
