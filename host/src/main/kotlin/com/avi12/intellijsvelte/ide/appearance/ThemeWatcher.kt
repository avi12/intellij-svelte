package com.avi12.intellijsvelte.ide.appearance

import com.intellij.ide.ui.LafManagerListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.colors.EditorColorsListener
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.util.Alarm

private const val SETTLE_MILLISECONDS = 100

/**
 * Calls [onChange] once after the IDE's look changed: the UI theme and the editor's colour scheme switch one after the
 * other, so the changes of a moment are gathered and the call sees both settled.
 */
internal class ThemeWatcher(
  parent: Disposable,
  private val onChange: () -> Unit
) {
  private val alarm = Alarm(Alarm.ThreadToUse.SWING_THREAD, parent)

  init {
    val connection = ApplicationManager.getApplication().messageBus.connect(parent)
    connection.subscribe(LafManagerListener.TOPIC, LafManagerListener { changed() })
    connection.subscribe(EditorColorsManager.TOPIC, EditorColorsListener { changed() })
  }

  private fun changed() {
    alarm.cancelAllRequests()
    alarm.addRequest(onChange, SETTLE_MILLISECONDS)
  }
}
