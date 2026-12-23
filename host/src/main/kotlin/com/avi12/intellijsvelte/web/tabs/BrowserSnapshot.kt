package com.avi12.intellijsvelte.web.tabs

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.projects.projectOfCall
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.TabsField
import com.avi12.intellijsvelte.wire.web.windows.WindowStateName
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.ex.FileEditorManagerEx
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.wm.WindowManager
import java.awt.Frame
import java.awt.KeyboardFocusManager
import java.awt.Window

private fun urlOf(file: VirtualFile): String =
  file.fileSystem
    .getNioPath(file)
    ?.toUri()
    ?.toString() ?: file.url

/** Whether a file is pinned in any split of its project. */
private fun isPinned(
  project: Project,
  file: VirtualFile
): Boolean = FileEditorManagerEx.getInstanceEx(project).windows.any { it.isFilePinned(file) }

private fun tabsOf(
  ids: BrowserIds,
  project: Project
): JsonValue {
  val manager = project.service<FileEditorManager>()
  val files = manager.openFiles
  ids.retainTabs(project, files.toSet())
  val selected = manager.selectedFiles.firstOrNull()
  return JsonArray(
    files.mapIndexed { index, file ->
      jsonObject(
        Field.ID to ids.tabId(project, file).toJson(),
        TabsField.INDEX to index.toJson(),
        TabsField.ACTIVE to (file == selected).toJson(),
        TabsField.PINNED to isPinned(project, file).toJson(),
        Field.TITLE to file.presentableName.toJson(),
        Field.URL to urlOf(file).toJson(),
        Field.PATH to file.path.toJson(),
        TabsField.FILE_TYPE to file.fileType.name.toJson()
      )
    }
  )
}

private fun stateOf(frame: Frame?): WindowStateName {
  val state = frame?.extendedState ?: Frame.NORMAL
  val isMinimized = state and Frame.ICONIFIED != 0
  val isMaximized = state and Frame.MAXIMIZED_BOTH == Frame.MAXIMIZED_BOTH
  return when {
    isMinimized -> WindowStateName.MINIMIZED
    isMaximized -> WindowStateName.MAXIMIZED
    else -> WindowStateName.NORMAL
  }
}

/** The project the active window shows (a dialog counts for its frame), if the IDE has the focus. */
private fun focusedProject(projects: List<Project>): Project? {
  val active = KeyboardFocusManager.getCurrentKeyboardFocusManager().activeWindow ?: return null
  val owners = generateSequence(active) { it.owner }.toSet<Window?>()
  val shown =
    projects.filter { project ->
      val frame: Window? = WindowManager.getInstance().getFrame(project)
      frame in owners
    }
  // One window can hold several projects, and only one of them is worked in
  return shown.singleOrNull() ?: projectOfCall(listOf(active))?.takeIf { it in shown }
}

private fun windowOf(
  ids: BrowserIds,
  project: Project,
  isFocused: Boolean
): JsonValue {
  val frame = WindowManager.getInstance().getFrame(project)
  val bounds = frame?.bounds
  return jsonObject(
    Field.ID to ids.windowId(project).toJson(),
    TabsField.FOCUSED to isFocused.toJson(),
    Field.STATE to stateOf(frame).wireName.toJson(),
    TabsField.LEFT to (bounds?.x ?: 0).toJson(),
    TabsField.TOP to (bounds?.y ?: 0).toJson(),
    Field.WIDTH to (bounds?.width ?: 0).toJson(),
    Field.HEIGHT to (bounds?.height ?: 0).toJson(),
    Field.NAME to project.name.toJson(),
    Field.BASE_PATH to project.basePath.toJson(),
    TabsField.TABS to tabsOf(ids, project)
  )
}

/** Every open project window with its tabs, as the app reads it. Used on the UI thread. */
internal fun browserSnapshot(current: Project): JsonValue {
  val ids = service<BrowserIds>()
  val projects = windowProjects()
  val focused = focusedProject(projects)
  val lastFocused = projectOfCall()?.takeIf { it in projects }
  return jsonObject(
    TabsField.WINDOWS to JsonArray(projects.map { windowOf(ids, it, it === focused) }),
    TabsField.CURRENT_WINDOW_ID to ids.windowId(current).toJson(),
    TabsField.LAST_FOCUSED_WINDOW_ID to (lastFocused?.let { ids.windowId(it).toJson() } ?: JsonNull)
  )
}
