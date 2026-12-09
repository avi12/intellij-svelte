package com.avi12.intellijsvelte.diff

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.diff.DiffContentFactory
import com.intellij.diff.DiffManager
import com.intellij.diff.DiffRequestFactory
import com.intellij.diff.contents.DiffContent
import com.intellij.diff.merge.MergeResult
import com.intellij.diff.requests.SimpleDiffRequest
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.readAction
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.fileTypes.FileTypeManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.text.StringUtil
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VfsUtilCore
import com.intellij.openapi.vfs.VirtualFile
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private const val DEFAULT_TITLE = "Compare"
private const val DEFAULT_FILE_NAME = "text.txt"

/** The diff and merge viewers of the IDE. */
internal fun diffHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  return mapOf(
    MessageType.SHOW_DIFF to { data -> showDiff(project, data) },
    MessageType.SHOW_MERGE to { data -> showMerge(project, data) }
  )
}

private fun fileOf(source: JsonValue): VirtualFile? {
  val path = source.member(Field.PATH).stringOrNull() ?: return null
  return requireNotNull(LocalFileSystem.getInstance().refreshAndFindFileByPath(path)) { "there is no file $path" }
}

/** The file type of a text side: by the request's file name, or by the file of the other side. */
private fun typeOf(
  data: JsonValue,
  sources: List<JsonValue>
): FileType {
  val name =
    data.member(Field.FILE_NAME).stringOrNull()
      ?: sources.firstNotNullOfOrNull { it.member(Field.PATH).stringOrNull()?.substringAfterLast('/') }
      ?: DEFAULT_FILE_NAME
  return FileTypeManager.getInstance().getFileTypeByFileName(name)
}

private suspend fun showDiff(
  project: Project,
  data: JsonValue
): JsonValue {
  val original = data.member(Field.ORIGINAL)
  val modified = data.member(Field.MODIFIED)
  val type = typeOf(data, listOf(original, modified))

  fun contentOf(source: JsonValue): DiffContent {
    val file = fileOf(source) ?: return DiffContentFactory.getInstance().create(project, linesOf(source), type)
    return DiffContentFactory.getInstance().create(project, file)
  }
  withContext(Dispatchers.EDT) {
    val request =
      SimpleDiffRequest(
        data.member(Field.TITLE).stringOrNull() ?: DEFAULT_TITLE,
        contentOf(original),
        contentOf(modified),
        data.member(Field.ORIGINAL_TITLE).stringOrNull() ?: "Original",
        data.member(Field.MODIFIED_TITLE).stringOrNull() ?: "Modified"
      )
    DiffManager.getInstance().showDiff(project, request)
  }
  return JsonNull
}

private fun linesOf(source: JsonValue): String =
  StringUtil.convertLineSeparators((source as? JsonString)?.value.orEmpty())

private suspend fun showMerge(
  project: Project,
  data: JsonValue
): JsonValue {
  val sources = listOf(data.member(Field.OURS), data.member(Field.BASE), data.member(Field.THEIRS))
  val texts =
    sources.map { source ->
      val file = fileOf(source) ?: return@map linesOf(source)
      readAction { StringUtil.convertLineSeparators(VfsUtilCore.loadText(file)) }
    }
  val type = typeOf(data, sources.toList())
  val merged = CompletableDeferred<String?>()
  withContext(Dispatchers.EDT) {
    // The result starts as the common ancestor, which the viewer's changes are applied to
    val output = EditorFactory.getInstance().createDocument(texts[1])
    val request =
      DiffRequestFactory.getInstance().createMergeRequest(
        project,
        type,
        output,
        texts,
        data.member(Field.TITLE).stringOrNull() ?: "Merge",
        listOf("Yours", "Result", "Theirs")
      ) { result -> merged.complete(output.text.takeUnless { result == MergeResult.CANCEL }) }
    DiffManager.getInstance().showMerge(project, request)
  }
  return jsonObject(Field.RESULT to merged.await().toJson())
}
