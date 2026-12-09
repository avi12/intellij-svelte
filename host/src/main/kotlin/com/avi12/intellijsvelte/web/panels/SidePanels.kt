package com.avi12.intellijsvelte.web.panels

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.web.tabs.BrowserIds
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.PanelsField
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** `chrome.sidePanel` over tool windows; the platform is only touched on the UI thread. */
internal class SidePanels(
  private val project: Project
) {
  /** How each tool window the app enabled or disabled was before the first time. */
  private val originals = mutableMapOf<ToolWindow, Boolean>()

  suspend fun open(data: JsonValue) =
    withContext(Dispatchers.EDT) {
      val toolWindow = targetOf(data)
      check(toolWindow.isAvailable) { "The tool window \"${data.requireString(Field.ID)}\" is disabled" }
      toolWindow.activate(null)
    }

  suspend fun close(data: JsonValue) = withContext(Dispatchers.EDT) { targetOf(data).hide(null) }

  suspend fun setOptions(data: JsonValue) =
    withContext(Dispatchers.EDT) {
      val toolWindow = targetOf(data)
      originals.putIfAbsent(toolWindow, toolWindow.isAvailable)
      toolWindow.isAvailable = data.member(PanelsField.ENABLED).booleanOrNull() == true
    }

  suspend fun readOptions(data: JsonValue): JsonValue =
    withContext(Dispatchers.EDT) { jsonObject(PanelsField.ENABLED to targetOf(data).isAvailable.toJson()) }

  fun restore() {
    if (project.isDisposed) {
      return
    }
    originals.forEach { (toolWindow, isAvailable) -> toolWindow.isAvailable = isAvailable }
    originals.clear()
  }

  private fun targetOf(data: JsonValue): ToolWindow {
    val id = data.requireString(Field.ID)
    val windowId = data.member(PanelsField.WINDOW_ID).intOrNull()
    val owner = windowId?.let { service<BrowserIds>().requireProject(it) } ?: project
    return ToolWindowManager.getInstance(owner).getToolWindow(id) ?: error("No tool window \"$id\"")
  }
}
