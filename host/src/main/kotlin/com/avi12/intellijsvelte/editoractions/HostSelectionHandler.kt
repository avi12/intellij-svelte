package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.ExtendWordSelectionHandler
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement

/**
 * Extend Selection through the providers' `selectionRanges`, for files of any language. The platform asks on the UI
 * thread for each element up from the caret, so only the innermost one answers, from what has arrived.
 */
class HostSelectionHandler :
  ExtendWordSelectionHandler,
  HostExtension {
  override fun canSelect(e: PsiElement): Boolean {
    val file = e.containingFile ?: return false
    return e.firstChild == null && providersWith(e.project, file, EditorHook.SELECTION_RANGES).isNotEmpty()
  }

  override fun select(
    e: PsiElement,
    editorText: CharSequence,
    cursorOffset: Int,
    editor: Editor
  ): List<TextRange> {
    val file = e.containingFile ?: return emptyList()
    val ranges = e.project.service<EditorRangesCache>().known(file, editor.document, EditorHook.SELECTION_RANGES)
    val selection = editor.selectionModel
    val selected =
      if (selection.hasSelection()) {
        Span(selection.selectionStart, selection.selectionEnd)
      } else {
        Span(cursorOffset, cursorOffset)
      }
    return EditorRanges
      .around(ranges.selection, selected)
      .filter { it.end <= editorText.length }
      .map { TextRange(it.start, it.end) }
  }
}
