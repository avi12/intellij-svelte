package com.avi12.intellijsvelte.web.bookmarks

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.data.BookmarksField
import com.intellij.openapi.project.Project

internal suspend fun addGroup(
  project: Project,
  data: JsonValue
): JsonValue {
  changing(project) { it.createGroup(data.requireString(Field.NAME)) }
  return JsonNull
}

internal suspend fun changeGroup(
  project: Project,
  data: JsonValue
): JsonValue {
  val name = data.requireString(Field.NAME)
  val newName = data.member(Field.NEW_NAME).stringOrNull()
  val shouldBeDefault = data.member(BookmarksField.SHOULD_BE_DEFAULT).booleanOrNull() == true
  changing(project) { manager ->
    val group = manager.requireGroup(name)
    val isRenamed = newName != null && newName != name
    if (isRenamed) {
      check(manager.getGroup(newName.orEmpty()) == null) { "A bookmark group \"$newName\" already exists" }
      group.name = newName.orEmpty()
    }
    if (shouldBeDefault) {
      group.isDefault = true
    }
  }
  return JsonNull
}

internal suspend fun removeGroup(
  project: Project,
  data: JsonValue
): JsonValue {
  changing(project) { it.requireGroup(data.requireString(Field.NAME)).remove() }
  return JsonNull
}
