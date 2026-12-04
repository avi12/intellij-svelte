package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import java.nio.file.Path

/** One file a template creates: its path inside the folder it is written to, and its text. */
internal data class TemplateFile(
  val path: String,
  val content: String
) {
  companion object {
    fun parseAll(files: JsonValue): List<TemplateFile> =
      files.itemsOrEmpty().map { TemplateFile(it.requireString(Field.PATH), it.requireString(Field.CONTENT)) }
  }
}

/** Where a template's file goes under [folder], or null for a path that leaves the folder or names none in it. */
internal fun resolveInside(
  folder: Path,
  path: String
): Path? {
  val base = folder.normalize()
  val target = runCatching { base.resolve(path).normalize() }.getOrNull() ?: return null
  val isInside = target.startsWith(base) && target != base
  return target.takeIf { isInside }
}
