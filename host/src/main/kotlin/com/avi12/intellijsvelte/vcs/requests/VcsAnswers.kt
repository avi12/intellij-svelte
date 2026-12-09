package com.avi12.intellijsvelte.vcs.requests

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** What happened to a file, by the names of `VcsStatus` in `src/protocol/areas/project/vcs.ts`. */
internal enum class FileChangeStatus(
  val wireName: String
) {
  ADDED("added"),
  MODIFIED("modified"),
  DELETED("deleted"),
  MOVED("moved");

  companion object {
    fun of(name: String?): FileChangeStatus? = entries.firstOrNull { it.wireName == name }

    /** What a change of the Commit window did, by where the file was and is. */
    fun between(
      before: String?,
      after: String?
    ): FileChangeStatus {
      val isNew = before == null
      val isGone = after == null
      val isElsewhere = before != after
      return when {
        isNew -> ADDED
        isGone -> DELETED
        isElsewhere -> MOVED
        else -> MODIFIED
      }
    }
  }
}

internal data class FileChange(
  val path: String,
  val status: FileChangeStatus,
  val previousPath: String?
) {
  /** Where the file was before, or null for a new one. */
  val beforePath: String? get() = (previousPath ?: path).takeUnless { status == FileChangeStatus.ADDED }

  val afterPath: String? get() = path.takeUnless { status == FileChangeStatus.DELETED }

  fun toRequest(root: String): JsonValue =
    jsonObject(
      Field.PATH to path.toJson(),
      Field.ROOT to root.toJson(),
      Field.STATUS to status.wireName.toJson(),
      Field.PREVIOUS_PATH to (previousPath?.toJson() ?: JsonNull)
    )
}

internal data class FileHistoryEntry(
  val revision: String,
  val author: String,
  val time: Long,
  val message: String,
  val content: String?
)

internal fun fileChangesOf(answer: JsonValue): List<FileChange> =
  answer.member(Field.CHANGES).itemsOrEmpty().mapNotNull { entry ->
    val path = entry.member(Field.PATH).stringOrNull() ?: return@mapNotNull null
    val status = FileChangeStatus.of(entry.member(Field.STATUS).stringOrNull()) ?: return@mapNotNull null
    FileChange(path, status, entry.member(Field.PREVIOUS_PATH).stringOrNull())
  }

internal fun historyOf(answer: JsonValue): List<FileHistoryEntry> =
  answer.member(Field.REVISIONS).itemsOrEmpty().mapNotNull { entry ->
    val revision = entry.member(Field.REVISION).stringOrNull() ?: return@mapNotNull null
    FileHistoryEntry(
      revision,
      entry.member(Field.AUTHOR).stringOrNull().orEmpty(),
      entry.member(Field.TIME).doubleOrNull()?.toLong() ?: 0L,
      entry.member(Field.MESSAGE).stringOrNull().orEmpty(),
      entry.member(Field.CONTENT).stringOrNull()
    )
  }
