package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.TypedHandlerDelegate
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** Applies the declared typing rules inside the keystroke, and only then asks `onTyped`, without waiting. */
class HostTypedHandler :
  TypedHandlerDelegate(),
  HostExtension {
  override fun beforeSelectionRemoved(
    c: Char,
    project: Project,
    editor: Editor,
    file: PsiFile
  ): Result {
    val selection = editor.selectionModel
    if (!selection.hasSelection()) {
      return Result.CONTINUE
    }
    val pair = TypingTable.rulesOf(project, file).surrounding(c) ?: return Result.CONTINUE
    val start = selection.selectionStart
    val end = selection.selectionEnd
    editor.document.insertString(end, pair.close)
    editor.document.insertString(start, pair.open)
    selection.setSelection(start + pair.open.length, end + pair.open.length)
    return Result.STOP
  }

  override fun beforeCharTyped(
    c: Char,
    project: Project,
    editor: Editor,
    file: PsiFile,
    fileType: FileType
  ): Result {
    val caret = editor.caretModel.offset
    val isOver = TypingTable.rulesOf(project, file).stepsOver(c, editor.document.immutableCharSequence, caret)
    if (!isOver) {
      return Result.CONTINUE
    }
    editor.caretModel.moveToOffset(caret + 1)
    return Result.STOP
  }

  override fun charTyped(
    c: Char,
    project: Project,
    editor: Editor,
    file: PsiFile
  ): Result {
    val covering = TypingTable.covering(project, file)
    if (covering.isEmpty()) {
      return Result.CONTINUE
    }
    val rules = TypingRules.merge(covering.map { it.second })
    rules.afterTyped(editor.document.immutableCharSequence, editor.caretModel.offset)?.let { change ->
      editor.document.replaceString(change.start, change.end, change.text)
      editor.caretModel.moveToOffset(change.caret)
    }
    val asked = covering.filter { it.second.asksAfter(c) }.map { it.first }
    if (asked.isNotEmpty()) {
      project.service<TypedRequests>().typed(editor, file, asked, c)
    }
    return Result.CONTINUE
  }
}
