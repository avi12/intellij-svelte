package com.avi12.intellijsvelte.web.bookmarks

import com.intellij.ide.bookmark.BookmarkGroup
import com.intellij.ide.bookmark.BookmarksManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.project.Project
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Runs a change of the bookmarks on the UI thread, where the IDE makes its own. */
internal suspend fun <Result> changing(
  project: Project,
  change: (BookmarksManager) -> Result
): Result = withContext(Dispatchers.EDT) { change(requireManager(project)) }

internal fun BookmarksManager.requireGroup(name: String): BookmarkGroup =
  getGroup(name) ?: error("No bookmark group \"$name\"")

internal fun BookmarksManager.createGroup(name: String): BookmarkGroup =
  addGroup(name, false) ?: error("A bookmark group \"$name\" already exists, or the name is empty")
