package com.avi12.intellijsvelte.dev.lookup

import com.intellij.codeInsight.completion.CodeCompletionHandlerBase
import com.intellij.codeInsight.completion.CompletionType
import com.intellij.codeInsight.lookup.LookupFocusDegree
import com.intellij.codeInsight.lookup.LookupManager
import com.intellij.codeInsight.lookup.impl.LookupImpl
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.project.Project
import com.intellij.util.Alarm

private const val RESTORE_TICKS = 20
private const val TICK_MS = 50

/**
 * The one entry point every kind of hot update goes through (a swapped class, an applied contribution, a provider
 * refresh): an open completion list asks again into the same lookup, so its rows follow the new answer while the
 * popup stays, with the typed prefix, the focus and the picked row (by lookup string) kept. The platform reuses a
 * lookup that is open (`markReused`) when completion is invoked again, which is what typing does.
 */
internal fun refreshOpenLookups() {
  ApplicationManager.getApplication().invokeLater({
    EditorFactory
      .getInstance()
      .allEditors
      .filter { it.project?.isDisposed == false }
      .forEach { editor ->
        val lookup = LookupManager.getActiveLookup(editor) as? LookupImpl
        lookup ?: return@forEach
        val project = editor.project ?: return@forEach
        val isOpenCompletion = lookup.isCompletion && !lookup.isLookupDisposed
        if (isOpenCompletion) {
          askAgain(project, lookup, editor)
        }
      }
  }, ModalityState.nonModal())
}

/** Whether any editor has a completion list open. */
internal fun hasOpenCompletionLookup(): Boolean =
  EditorFactory.getInstance().allEditors.any {
    val lookup = LookupManager.getActiveLookup(it) as? LookupImpl
    lookup?.isCompletion == true
  }

private fun askAgain(
  project: Project,
  lookup: LookupImpl,
  editor: Editor
) {
  val selected = lookup.currentItem?.lookupString
  val focus = lookup.lookupFocusDegree
  val isAutoPopup = focus == LookupFocusDegree.UNFOCUSED
  CodeCompletionHandlerBase(CompletionType.BASIC, false, isAutoPopup, false).invokeCompletion(project, editor, 1)
  restoreSelection(lookup, selected, focus)
}

/** The rows arrive as the providers answer, so the pick is put back once its row is there, for a short while. */
private fun restoreSelection(
  lookup: LookupImpl,
  selected: String?,
  focus: LookupFocusDegree,
  ticks: Int = 0
) {
  val isDone = lookup.isLookupDisposed || ticks >= RESTORE_TICKS
  if (isDone) {
    return
  }
  val index =
    LookupSelection.restoredIndex(selected, lookup.currentItem?.lookupString, lookup.items.map { it.lookupString })
  index?.let {
    lookup.currentItem = lookup.items[it]
    lookup.lookupFocusDegree = focus
    return
  }
  Alarm(Alarm.ThreadToUse.SWING_THREAD, lookup).addRequest({
    restoreSelection(lookup, selected, focus, ticks + 1)
  }, TICK_MS)
}
