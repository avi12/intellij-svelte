package com.avi12.intellijsvelte.web.tabs

import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.TabsField
import com.avi12.intellijsvelte.wire.web.windows.WindowStateName
import com.intellij.ide.impl.ProjectUtil
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.wm.WindowManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.awt.Frame
import java.nio.file.Files
import java.nio.file.Path

internal suspend fun openWindow(data: JsonValue): JsonValue {
  val folder = Path.of(data.requireString(Field.PATH))
  val isThere = blocking { Files.exists(folder) }
  if (!isThere) {
    error("No such folder: $folder")
  }
  return withContext(Dispatchers.EDT) {
    val project = ProjectUtil.openOrImport(folder, null, true) ?: error("The IDE did not open $folder")
    service<BrowserIds>().windowId(project).toJson()
  }
}

private fun extendedState(name: String): Int =
  when (WindowStateName.entries.first { it.wireName == name }) {
    WindowStateName.NORMAL -> Frame.NORMAL
    WindowStateName.MINIMIZED -> Frame.ICONIFIED
    WindowStateName.MAXIMIZED -> Frame.MAXIMIZED_BOTH
  }

internal suspend fun updateWindow(
  windowId: Int,
  data: JsonValue
) {
  val state = data.member(Field.STATE).stringOrNull()
  val left = data.member(TabsField.LEFT).intOrNull()
  val top = data.member(TabsField.TOP).intOrNull()
  val width = data.member(Field.WIDTH).intOrNull()
  val height = data.member(Field.HEIGHT).intOrNull()
  val isFocusWanted = data.member(TabsField.FOCUSED).booleanOrNull() == true
  withContext(Dispatchers.EDT) {
    val project = service<BrowserIds>().requireProject(windowId)
    val frame = WindowManager.getInstance().getFrame(project) ?: error("Window $windowId has no frame")
    state?.let { frame.extendedState = extendedState(it) }
    val isMoved = listOf(left, top, width, height).any { it != null }
    if (isMoved) {
      frame.setBounds(left ?: frame.x, top ?: frame.y, width ?: frame.width, height ?: frame.height)
    }
    if (isFocusWanted) {
      ProjectUtil.focusProjectWindow(project, true)
    }
  }
}

/** Closes a window's project, after the answer is on its way: the window may be the app's own. */
internal suspend fun closeWindow(windowId: Int) {
  val project = withContext(Dispatchers.EDT) { service<BrowserIds>().requireProject(windowId) }
  ApplicationManager.getApplication().invokeLater {
    if (!project.isDisposed) {
      ProjectManager.getInstance().closeAndDispose(project)
    }
  }
}
