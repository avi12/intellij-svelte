package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/**
 * The facts of an IDE object that travel with its handle, so a TypeScript extension can read them without a call
 * back. `HandleProjections` in `src/extensions/types.ts` types exactly these; add both together.
 */
internal object Projections {
  fun of(value: Any): Map<String, JsonValue> =
    when (value) {
      is Project -> mapOf(Field.NAME to value.name.toJson(), Field.BASE_PATH to value.basePath.toJson())
      is VirtualFile -> mapOf(Field.NAME to value.name.toJson(), Field.PATH to value.path.toJson())
      else -> emptyMap()
    }
}
