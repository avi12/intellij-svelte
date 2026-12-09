package com.avi12.intellijsvelte.web.files

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.web.data.ChooserMode
import com.intellij.openapi.application.EDT
import com.intellij.openapi.fileChooser.FileChooser
import com.intellij.openapi.fileChooser.FileChooserDescriptor
import com.intellij.openapi.fileChooser.FileChooserFactory
import com.intellij.openapi.fileChooser.FileSaverDescriptor
import com.intellij.openapi.vfs.LocalFileSystem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.file.Path

/** The IDE's save dialog, on the UI thread: the chosen path, or `null` when it was closed. */
internal suspend fun IdeContext.chooseSavePath(
  descriptor: FileSaverDescriptor,
  folder: Path?,
  name: String
): String? =
  withContext(Dispatchers.EDT) {
    val dialog = FileChooserFactory.getInstance().createSaveFileDialog(descriptor, project)
    dialog.save(folder, name)?.file?.absolutePath
  }

/** The chosen paths; none when the dialog was closed. */
internal suspend fun IdeContext.chooseFiles(request: ChooserRequest): JsonValue {
  val start: String? = request.startPath ?: project.basePath
  val isSave = request.mode == ChooserMode.SAVE
  val paths =
    if (isSave) {
      listOfNotNull(chooseSave(request, start?.let(Path::of)))
    } else {
      chooseExisting(request, start)
    }
  return JsonArray(paths.map { it.toJson() })
}

private suspend fun IdeContext.chooseSave(
  request: ChooserRequest,
  folder: Path?
): String? {
  val descriptor = FileSaverDescriptor(request.title.orEmpty(), request.description.orEmpty())
  descriptor.withShowHiddenFiles(request.isShowingHiddenFiles)
  return chooseSavePath(descriptor, folder, request.suggestedName.orEmpty())
}

private suspend fun IdeContext.chooseExisting(
  request: ChooserRequest,
  start: String?
): List<String> {
  val isDirectory = request.mode == ChooserMode.DIRECTORY
  val isFile = !isDirectory
  // Files, folders, jars, jars as files, the contents of jars, more than one.
  val descriptor = FileChooserDescriptor(isFile, isDirectory, isFile, isFile, false, request.isMultiple)
  descriptor.withShowHiddenFiles(request.isShowingHiddenFiles)
  request.title?.let(descriptor::withTitle)
  request.description?.let(descriptor::withDescription)
  if (request.extensions.isNotEmpty()) {
    val suffixes = request.extensions.map { ".$it" }
    descriptor.withFileFilter { file -> suffixes.any { file.name.endsWith(it, ignoreCase = true) } }
  }
  val selected = start?.let { blocking { LocalFileSystem.getInstance().refreshAndFindFileByPath(it) } }
  return withContext(Dispatchers.EDT) {
    FileChooser.chooseFiles(descriptor, project, selected).map { it.path }
  }
}
