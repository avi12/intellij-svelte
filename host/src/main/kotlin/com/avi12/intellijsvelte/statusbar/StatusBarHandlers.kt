package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.hint.HintManager
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.wm.WindowManager

/** The widgets the app fills, the status bar's message slot, and a hint over the editor. */
internal fun statusBarHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val onUiThread = { action: () -> Unit -> ApplicationManager.getApplication().invokeLater(action, project.disposed) }
  return mapOf(
    MessageType.UPDATE_STATUS_BAR_WIDGET to { data ->
      project.service<StatusBarWidgetStates>().update(data.requireString(Field.WIDGET_ID), data)
      JsonNull
    },
    MessageType.SET_STATUS_BAR_MESSAGE to { data ->
      val text = data.requireString(Field.TEXT)
      onUiThread { WindowManager.getInstance().getStatusBar(project)?.setInfo(text) }
      JsonNull
    },
    MessageType.SHOW_HINT to { data ->
      val text = data.requireString(Field.TEXT)
      onUiThread {
        val editor = FileEditorManager.getInstance(project).selectedTextEditor ?: return@onUiThread
        HintManager.getInstance().showInformationHint(editor, text)
      }
      JsonNull
    }
  )
}
