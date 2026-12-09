package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.BookmarksField
import com.intellij.ide.bookmark.Bookmark
import com.intellij.ide.bookmark.BookmarkGroup
import com.intellij.ide.bookmark.BookmarkType
import com.intellij.ide.bookmark.BookmarksManager
import com.intellij.ide.bookmark.FileBookmark
import com.intellij.ide.bookmark.LineBookmark
import com.intellij.openapi.project.Project

internal fun requireManager(project: Project): BookmarksManager =
  BookmarksManager.getInstance(project) ?: error("Bookmarks are off: enable the bundled Bookmarks plugin")

/** The groups with their bookmarks of local files and folders; other kinds of bookmarks have no URL. */
internal fun readGroups(project: Project): JsonValue {
  val manager = requireManager(project)
  return JsonArray(manager.groups.map { groupJson(manager, it) })
}

private fun groupJson(
  manager: BookmarksManager,
  group: BookmarkGroup
): JsonValue {
  val bookmarks = group.getBookmarks().filterIsInstance<FileBookmark>().filter { it.file.isInLocalFileSystem }
  return jsonObject(
    Field.NAME to group.name.toJson(),
    BookmarksField.IS_DEFAULT to group.isDefault.toJson(),
    BookmarksField.BOOKMARKS to JsonArray(bookmarks.map { bookmarkJson(manager, group, it) })
  )
}

private fun bookmarkJson(
  manager: BookmarksManager,
  group: BookmarkGroup,
  bookmark: FileBookmark
): JsonValue =
  jsonObject(
    Field.PATH to bookmark.file.path.toJson(),
    Field.LINE to lineJson(bookmark),
    Field.TITLE to group.getDescription(bookmark).orEmpty().toJson(),
    BookmarksField.MNEMONIC to mnemonicJson(manager, bookmark)
  )

private fun lineJson(bookmark: FileBookmark): JsonValue {
  val line = (bookmark as? LineBookmark)?.line ?: return JsonNull
  return JsonNumber(line.toDouble())
}

private fun mnemonicJson(
  manager: BookmarksManager,
  bookmark: Bookmark
): JsonValue {
  val type = manager.getType(bookmark)
  val isPlain = type == null || type == BookmarkType.DEFAULT
  if (isPlain) {
    return JsonNull
  }
  return type.mnemonic.toString().toJson()
}
