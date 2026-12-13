package com.avi12.intellijsvelte.completion.keywords

import java.nio.file.Files
import java.nio.file.Path

/**
 * The keyword table of the host project's resources folder, in a development run: read again when the file's
 * modified time or size is not what the table in hand was read at, so an edit of it applies to the next completion
 * with no reload.
 */
internal class DiskTable {
  private data class Read(
    val file: Path,
    val modified: Long,
    val size: Long,
    val table: CssKeywordDocs
  )

  @Volatile private var last: Read? = null

  /** The table [file] holds now. */
  fun of(file: Path): CssKeywordDocs {
    val modified = Files.getLastModifiedTime(file).toMillis()
    val size = Files.size(file)
    last?.takeIf { it.file == file && it.modified == modified && it.size == size }?.let { return it.table }
    val table = CssKeywordDocs.parse(Files.readString(file))
    last = Read(file, modified, size, table)
    return table
  }
}
