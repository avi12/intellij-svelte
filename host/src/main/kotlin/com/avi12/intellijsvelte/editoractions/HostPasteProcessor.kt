package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.CopyPastePreProcessor
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.RawText
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** Pastes as the IDE would, then asks the providers' `paste` about the text now between where it began and the caret. */
class HostPasteProcessor :
  CopyPastePreProcessor,
  HostExtension {
  override fun preprocessOnCopy(
    file: PsiFile,
    startOffsets: IntArray,
    endOffsets: IntArray,
    text: String
  ): String? = null

  override fun preprocessOnPaste(
    project: Project,
    file: PsiFile,
    editor: Editor,
    text: String,
    rawText: RawText?
  ): String {
    val selection = editor.selectionModel
    val start =
      if (selection.hasSelection()) {
        selection.selectionStart
      } else {
        editor.caretModel.offset
      }
    project.service<EditorActionRequests>().after(editor, file, EditorHook.PASTE, start)
    return text
  }
}
