package com.avi12.intellijsvelte.indexes.reading

import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.util.indexing.FileBasedIndex
import com.intellij.util.indexing.ID

/** One occurrence, as `queryIndex` answers it. */
internal data class Occurrence(
  val key: String,
  val path: String,
  val start: Int,
  val end: Int
)

/** Reads one index in a project's files. Call it in a read action, while the project has an index. */
internal class IndexQueries(
  private val project: Project,
  private val id: ID<String, List<Int>>
) {
  private val index = FileBasedIndex.getInstance()
  private val scope = GlobalSearchScope.projectScope(project)

  /** Every key the storage holds, in no order: also those no file has any more, which [isUsed] tells apart. */
  fun storedKeys(): Collection<String> = index.getAllKeys(id, project)

  fun isUsed(key: String): Boolean = index.getContainingFiles(id, key, scope).isNotEmpty()

  fun occurrences(key: String): List<Occurrence> {
    val found = mutableListOf<Occurrence>()
    val collect =
      FileBasedIndex.ValueProcessor { file: VirtualFile, offsets: List<Int> ->
        offsets.chunked(2).forEach { (start, end) -> found.add(Occurrence(key, file.path, start, end)) }
        true
      }
    index.processValues(id, key, null, collect, scope)
    return found.sortedWith(compareBy({ it.path }, { it.start }))
  }
}
