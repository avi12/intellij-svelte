package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.moveUpDown.LineRange
import com.intellij.codeInsight.editorActions.moveUpDown.StatementUpDownMover
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiFile

/**
 * Move Statement Up/Down through the providers' `statements`: the statement on the caret's line swaps with its
 * sibling, blank lines between them included; with no statement there the IDE moves lines as usual.
 */
class HostStatementMover :
  StatementUpDownMover(),
  HostExtension {
  override fun checkAvailable(
    editor: Editor,
    file: PsiFile,
    info: MoveInfo,
    down: Boolean
  ): Boolean {
    val document = editor.document
    val ranges = file.project.service<EditorRangesCache>().known(file, document, EditorHook.STATEMENTS)
    if (ranges.statements.isEmpty()) {
      return false
    }
    val lines =
      ranges.statements.map { Lines(document.getLineNumber(it.start), document.getLineNumber(it.end - 1)) }
    val caretLine = document.getLineNumber(editor.caretModel.offset)
    val move = StatementMove.of(lines, caretLine, down) ?: return false
    info.toMove = LineRange(move.statement.first, move.statement.last + 1)
    val neighbour = move.neighbour ?: return info.prohibitMove()
    info.toMove2 =
      if (down) {
        LineRange(move.statement.last + 1, neighbour.last + 1)
      } else {
        LineRange(neighbour.first, move.statement.first)
      }
    return true
  }
}
