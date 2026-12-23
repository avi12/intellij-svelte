package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.enter.EnterHandlerDelegate
import com.intellij.codeInsight.editorActions.enter.EnterHandlerDelegate.Result
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiFile

/** Writes the `appendText` of the rule that matches the line Enter was pressed on. */
class HostEnterHandler :
  EnterHandlerDelegate,
  HostExtension {
  override fun postProcessEnter(
    file: PsiFile,
    editor: Editor,
    dataContext: DataContext
  ): Result {
    val document = editor.document
    val caret = editor.caretModel.offset
    val line = document.getLineNumber(caret)
    val isFirstLine = line == 0
    if (isFirstLine) {
      return Result.Continue
    }
    val previous =
      document.immutableCharSequence.subSequence(
        document.getLineStartOffset(line - 1),
        document.getLineEndOffset(line - 1)
      )
    val lineStart = document.getText(TextRange(document.getLineStartOffset(line), caret))
    val append = TypingTable.rulesOf(file.project, file).onEnter(previous, lineStart) ?: return Result.Continue
    document.insertString(caret, append)
    editor.caretModel.moveToOffset(caret + append.length)
    return Result.Continue
  }
}
