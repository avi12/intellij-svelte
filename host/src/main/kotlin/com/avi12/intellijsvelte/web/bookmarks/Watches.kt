package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.BookmarksMessage
import com.avi12.intellijsvelte.wire.web.data.BookmarksField
import com.avi12.intellijsvelte.wire.web.data.BookmarksTopic
import com.intellij.ide.bookmark.Bookmark
import com.intellij.ide.bookmark.BookmarkGroup
import com.intellij.ide.bookmark.BookmarksListener
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.FileEditorManagerEvent
import com.intellij.openapi.fileEditor.FileEditorManagerListener
import com.intellij.openapi.vfs.VirtualFile
import java.util.concurrent.ConcurrentHashMap

/**
 * Listens for as long as the host lives, since closed files are remembered from the start; the app is only told
 * about what it asked to watch.
 */
internal class Watches(
  private val context: IdeContext,
  private val closed: ClosedFiles
) {
  private val watched = ConcurrentHashMap.newKeySet<BookmarksTopic>()

  init {
    val connection = context.project.messageBus.connect(context.parent)
    connection.subscribe(BookmarksListener.TOPIC, bookmarksListener())
    connection.subscribe(FileEditorManagerListener.FILE_EDITOR_MANAGER, editorListener())
  }

  fun watch(data: JsonValue): JsonValue {
    val wireName = data.requireString(BookmarksField.TOPIC)
    val topic = BookmarksTopic.entries.firstOrNull { it.wireName == wireName } ?: error("No topic \"$wireName\"")
    val isWatching = data.member(Field.IS_WATCHING).booleanOrNull() == true
    if (isWatching) {
      watched += topic
    } else {
      watched -= topic
    }
    return JsonNull
  }

  fun clear() = watched.clear()

  private fun report(
    topic: BookmarksTopic,
    message: String,
    data: JsonValue = JsonNull
  ) {
    if (topic in watched) {
      context.send(message, data)
    }
  }

  private fun bookmarksChanged() = report(BookmarksTopic.BOOKMARKS, BookmarksMessage.BOOKMARKS_CHANGED)

  private fun bookmarksListener(): BookmarksListener =
    object : BookmarksListener {
      override fun groupAdded(group: BookmarkGroup) = bookmarksChanged()

      override fun groupRemoved(group: BookmarkGroup) = bookmarksChanged()

      override fun groupRenamed(group: BookmarkGroup) = bookmarksChanged()

      override fun bookmarkAdded(
        group: BookmarkGroup,
        bookmark: Bookmark
      ) = bookmarksChanged()

      override fun bookmarkRemoved(
        group: BookmarkGroup,
        bookmark: Bookmark
      ) = bookmarksChanged()

      override fun bookmarkChanged(
        group: BookmarkGroup,
        bookmark: Bookmark
      ) = bookmarksChanged()

      override fun bookmarkTypeChanged(bookmark: Bookmark) = bookmarksChanged()
    }

  private fun editorListener(): FileEditorManagerListener =
    object : FileEditorManagerListener {
      override fun selectionChanged(event: FileEditorManagerEvent) {
        val file = event.newFile?.takeIf { it.isInLocalFileSystem } ?: return
        report(BookmarksTopic.VISITS, BookmarksMessage.FILE_VISITED, jsonObject(Field.PATH to file.path.toJson()))
      }

      override fun fileClosed(
        source: FileEditorManager,
        file: VirtualFile
      ) {
        // A tab moved between splits closes while the file stays open
        val isGone = file.isInLocalFileSystem && !source.isFileOpen(file)
        if (isGone) {
          closed.add(file.path, System.currentTimeMillis())
          report(BookmarksTopic.CLOSED_FILES, BookmarksMessage.CLOSED_FILES_CHANGED)
        }
      }
    }
}
