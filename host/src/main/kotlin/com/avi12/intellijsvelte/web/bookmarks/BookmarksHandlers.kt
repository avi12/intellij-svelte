package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.wire.web.BookmarksMessage
import com.intellij.openapi.application.readAction
import com.intellij.openapi.components.service

/** The messages of chrome.bookmarks, chrome.history and chrome.sessions. */
internal fun IdeContext.bookmarksHandlers(): Map<String, IdeHandler> {
  val closed = state.keep { ClosedFiles() }
  val watches = state.keep { Watches(this, closed).also { project.service<SessionResources>().onEnd(it::clear) } }
  return mapOf(
    BookmarksMessage.READ_BOOKMARKS to { _ -> readAction { readGroups(project) } },
    BookmarksMessage.ADD_BOOKMARK_GROUP to { data -> addGroup(project, data) },
    BookmarksMessage.CHANGE_BOOKMARK_GROUP to { data -> changeGroup(project, data) },
    BookmarksMessage.REMOVE_BOOKMARK_GROUP to { data -> removeGroup(project, data) },
    BookmarksMessage.ADD_BOOKMARK to { data -> addBookmark(project, data) },
    BookmarksMessage.CHANGE_BOOKMARK to { data -> changeBookmark(project, data) },
    BookmarksMessage.REMOVE_BOOKMARK to { data -> removeBookmark(project, data) },
    BookmarksMessage.READ_HISTORY to { _ -> readAction { readHistory(project) } },
    BookmarksMessage.DELETE_HISTORY to { data -> deleteHistory(project, data) },
    BookmarksMessage.READ_CLOSED_FILES to { _ -> JsonArray(closed.list().map(::closedFileJson)) },
    BookmarksMessage.RESTORE_CLOSED_FILE to { data -> restoreClosedFile(project, closed, data) },
    BookmarksMessage.READ_RECENT_PROJECTS to { _ -> readRecentProjects() },
    BookmarksMessage.WATCH_HOST to { data -> watches.watch(data) }
  )
}
