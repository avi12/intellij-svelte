package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.BackspaceHandlerDelegate
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.util.Key
import com.intellij.psi.PsiFile

/** Backspace in an empty pair takes the closing character with it. */
class HostBackspaceHandler :
  BackspaceHandlerDelegate(),
  HostExtension {
  override fun beforeCharDeleted(
    c: Char,
    file: PsiFile,
    editor: Editor
  ) {
    val document = editor.document
    val rules = TypingTable.rulesOf(file.project, file)
    val close = rules.emptyPairClose(c, document.immutableCharSequence, editor.caretModel.offset)
    editor.putUserData(PENDING, close?.let { Pending(it, document.textLength) })
  }

  override fun charDeleted(
    c: Char,
    file: PsiFile,
    editor: Editor
  ): Boolean {
    val pending = editor.getUserData(PENDING) ?: return false
    editor.putUserData(PENDING, null)
    val document = editor.document
    val caret = editor.caretModel.offset
    // The IDE's own pairing may have taken the closing character already
    val isLeft = document.textLength == pending.length - 1 && caret < document.textLength
    val isStillNext = isLeft && document.immutableCharSequence[caret] == pending.close
    if (isStillNext) {
      document.deleteString(caret, caret + 1)
    }
    return isStillNext
  }

  private class Pending(
    val close: Char,
    val length: Int
  )

  private companion object {
    val PENDING = Key.create<Pending>("intellij-svelte.typing.pendingClose")
  }
}
