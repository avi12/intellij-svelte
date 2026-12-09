package com.avi12.intellijsvelte.web.tabs

import com.avi12.intellijsvelte.documents.requireFile
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.TabsField
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.fileEditor.ex.FileEditorManagerEx
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun setPinned(
  project: Project,
  file: VirtualFile,
  isPinned: Boolean
) {
  val splits = FileEditorManagerEx.getInstanceEx(project).windows.filter { file in it.fileList }
  splits.forEach { it.setFilePinned(file, isPinned) }
}

/** Opens a file; opening selects it, so a tab opened in the background gives the selection back. */
internal suspend fun openTab(
  current: Project,
  data: JsonValue
): JsonValue {
  val file = blocking { requireFile(data.requireString(Field.PATH)) }
  val isActive = data.member(TabsField.ACTIVE).booleanOrNull() == true
  val isPinned = data.member(TabsField.PINNED).booleanOrNull() == true
  val windowId = data.member(TabsField.WINDOW_ID).intOrNull()
  return withContext(Dispatchers.EDT) {
    val ids = service<BrowserIds>()
    val project = windowId?.let(ids::requireProject) ?: current
    val manager = project.service<FileEditorManager>()
    val previous = manager.selectedFiles.firstOrNull()
    OpenFileDescriptor(project, file).navigate(isActive)
    if (!manager.isFileOpen(file)) {
      error("The IDE has no editor for ${file.path}")
    }
    if (isPinned) {
      setPinned(project, file, true)
    }
    if (!isActive) {
      previous?.let { OpenFileDescriptor(project, it).navigate(false) }
    }
    ids.tabId(project, file).toJson()
  }
}

internal suspend fun updateTab(
  tabId: Int,
  data: JsonValue
) {
  val isActivation = data.member(TabsField.ACTIVE).booleanOrNull() == true
  val isPinned = data.member(TabsField.PINNED).booleanOrNull()
  withContext(Dispatchers.EDT) {
    val (project, file) = service<BrowserIds>().requireTab(tabId)
    isPinned?.let { setPinned(project, file, it) }
    if (isActivation) {
      OpenFileDescriptor(project, file).navigate(true)
    }
  }
}

internal suspend fun closeTabs(tabIds: List<Int>) {
  withContext(Dispatchers.EDT) {
    val ids = service<BrowserIds>()
    // Every id is looked up first, so a wrong one closes nothing
    val found = tabIds.map(ids::requireTab)
    found.forEach { (project, file) -> project.service<FileEditorManager>().closeFile(file) }
  }
}

/** Rereads a tab's file from the disk, over what was not saved. */
internal suspend fun reloadTab(tabId: Int) {
  val file = withContext(Dispatchers.EDT) { service<BrowserIds>().requireTab(tabId).second }
  blocking { file.refresh(false, false) }
  withContext(Dispatchers.EDT) {
    val documents = FileDocumentManager.getInstance()
    documents.getCachedDocument(file)?.let { document ->
      ApplicationManager.getApplication().runWriteAction { documents.reloadFromDisk(document) }
    }
  }
}
