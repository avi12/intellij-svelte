package com.avi12.intellijsvelte.indexes.reading

import com.avi12.intellijsvelte.indexes.IndexSettings
import com.avi12.intellijsvelte.language.naming.declarationIndexName
import com.intellij.openapi.project.Project
import com.intellij.util.indexing.ID

/** `declarations:<language id>` asks a grammar language's own index. */
private const val DECLARATIONS_PREFIX = "declarations:"

private fun idOf(name: String): String {
  val isDeclarations = name.startsWith(DECLARATIONS_PREFIX)
  if (isDeclarations) {
    return declarationIndexName(name.removePrefix(DECLARATIONS_PREFIX))
  }
  val definition =
    requireNotNull(IndexSettings.definitions.firstOrNull { it.name == name }) {
      "This plugin has no index named $name: add entrypoints/$name.index.ts"
    }
  return definition.id
}

/** The index the app calls [name]. Making one fails for a name the plugin has no index for, before anything waits. */
internal class IndexSource(
  private val project: Project,
  private val name: String
) {
  private val id = idOf(name)

  /** What reads it in the read action that asks, once the project has an index. */
  fun queries(): IndexQueries {
    val registered =
      checkNotNull(ID.findByName<String, List<Int>>(id)) {
        "The IDE has not registered the index $name yet"
      }
    return IndexQueries(project, registered)
  }
}
