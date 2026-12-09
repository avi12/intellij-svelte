package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.documents.requireFile
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.BookmarksField
import com.intellij.ide.RecentProjectListActionProvider
import com.intellij.ide.ReopenProjectAction
import com.intellij.openapi.application.EDT
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.fileEditor.impl.EditorHistoryManager
import com.intellij.openapi.project.Project
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The files the editor remembers, the latest first (the IDE keeps the latest last). */
internal fun readHistory(project: Project): JsonValue {
  val files = EditorHistoryManager.getInstance(project).fileList.filter { it.isInLocalFileSystem }
  return JsonArray(files.asReversed().map { it.path.toJson() })
}

internal suspend fun deleteHistory(
  project: Project,
  data: JsonValue
): JsonValue {
  val path = data.member(Field.PATH).stringOrNull()
  withContext(Dispatchers.EDT) {
    val history = EditorHistoryManager.getInstance(project)
    val isEverything = path == null
    if (isEverything) {
      history.removeAllFiles()
    } else {
      history.fileList.filter { it.path == path }.forEach(history::removeFile)
    }
  }
  return JsonNull
}

internal fun closedFileJson(file: ClosedFile): JsonValue =
  jsonObject(
    Field.ID to file.id.toJson(),
    Field.PATH to file.path.toJson(),
    BookmarksField.CLOSED_AT to JsonNumber(file.closedAt.toDouble())
  )

internal suspend fun restoreClosedFile(
  project: Project,
  closed: ClosedFiles,
  data: JsonValue
): JsonValue {
  val taken = closed.take(data.member(Field.ID).stringOrNull()) ?: return JsonNull
  val file = blocking { requireFile(taken.path) }
  withContext(Dispatchers.EDT) { OpenFileDescriptor(project, file).navigate(true) }
  return closedFileJson(taken)
}

/** The projects of the IDE's reopen list, which leaves out the open one. Read on the UI thread, where menus are built. */
internal suspend fun readRecentProjects(): JsonValue =
  withContext(Dispatchers.EDT) {
    val actions = RecentProjectListActionProvider.getInstance().getActions(addClearListItem = false, useGroups = false)
    JsonArray(
      actions.filterIsInstance<ReopenProjectAction>().map {
        jsonObject(Field.PATH to it.projectPath.toJson(), Field.NAME to it.projectNameToDisplay.toJson())
      }
    )
  }
