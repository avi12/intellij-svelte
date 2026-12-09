package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.documents.requireFile
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.BookmarksField
import com.intellij.ide.bookmark.Bookmark
import com.intellij.ide.bookmark.BookmarkGroup
import com.intellij.ide.bookmark.BookmarkProvider
import com.intellij.ide.bookmark.BookmarkType
import com.intellij.ide.bookmark.BookmarksManager
import com.intellij.ide.bookmark.FileBookmark
import com.intellij.ide.bookmark.LineBookmark
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** A bookmark of a line (from 0), or of a whole file or folder, made by whichever provider takes it. */
private fun createBookmark(
  project: Project,
  file: VirtualFile,
  line: Int?
): Bookmark {
  val attributes =
    buildMap {
      put("url", file.url)
      line?.let { put("line", it.toString()) }
    }
  val providers = BookmarkProvider.EP.getExtensions(project).sortedByDescending { it.weight }
  return providers.firstNotNullOfOrNull { it.createBookmark(attributes) } ?: error("Can't bookmark ${file.path}")
}

private fun typeOf(mnemonic: String?): BookmarkType {
  val character = mnemonic?.singleOrNull() ?: return BookmarkType.DEFAULT
  return BookmarkType.get(character)
}

/** Adds to the named group, or to the default one, made under the project's name when there is none. */
internal suspend fun addBookmark(
  project: Project,
  data: JsonValue
): JsonValue {
  val file = blocking { requireFile(data.requireString(Field.PATH)) }
  val line = data.member(Field.LINE).intOrNull()
  val groupName = data.member(BookmarksField.GROUP).stringOrNull()
  val title = data.requireString(Field.TITLE)
  val type = typeOf(data.member(BookmarksField.MNEMONIC).stringOrNull())
  return changing(project) { manager ->
    val group =
      groupName?.let { manager.requireGroup(it) }
        ?: manager.defaultGroup
        ?: manager.createGroup(project.name).also { it.isDefault = true }
    val isAdded = group.add(createBookmark(project, file, line), type, title)
    check(isAdded) { "${file.path} is already bookmarked in \"${group.name}\"" }
    group.name
  }.toJson()
}

/** The bookmark a message names, by its group, file and line. */
private fun BookmarksManager.locate(data: JsonValue): Pair<BookmarkGroup, Bookmark> {
  val group = requireGroup(data.requireString(BookmarksField.GROUP))
  val path = data.requireString(Field.PATH)
  val line = data.member(Field.LINE).intOrNull()
  val bookmark =
    group.getBookmarks().filterIsInstance<FileBookmark>().firstOrNull {
      it.file.path == path && (it as? LineBookmark)?.line == line
    } ?: error("No bookmark of $path in \"${group.name}\"")
  return group to bookmark
}

internal suspend fun changeBookmark(
  project: Project,
  data: JsonValue
): JsonValue {
  val title = data.member(Field.TITLE).stringOrNull()
  val isMnemonicChanged = data.member(BookmarksField.IS_MNEMONIC_CHANGED).booleanOrNull() == true
  val type = typeOf(data.member(BookmarksField.MNEMONIC).stringOrNull())
  changing(project) { manager ->
    val (group, bookmark) = manager.locate(data)
    title?.let { group.setDescription(bookmark, it) }
    if (isMnemonicChanged) {
      manager.setType(bookmark, type)
    }
  }
  return JsonNull
}

internal suspend fun removeBookmark(
  project: Project,
  data: JsonValue
): JsonValue {
  changing(project) { manager ->
    val (group, bookmark) = manager.locate(data)
    group.remove(bookmark)
  }
  return JsonNull
}
