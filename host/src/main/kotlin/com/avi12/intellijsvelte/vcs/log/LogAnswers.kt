package com.avi12.intellijsvelte.vcs.log

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

private val HEXADECIMAL = Regex("[0-9a-fA-F]+")

/**
 * The hash the IDE knows a commit by. It accepts hexadecimal text only, so an id of another shape (a number with a
 * letter prefix, a name) is spelled as the hexadecimal of its bytes; a real hash is kept as it is.
 */
internal fun hashTextOf(id: String): String =
  if (HEXADECIMAL.matches(id)) {
    id
  } else {
    id.toByteArray().joinToString("") { "%02x".format(it.toInt() and BYTE_MASK) }
  }

private const val BYTE_MASK = 0xff

/** What a name points at, as `VcsRefKind` of `src/protocol/areas/project/vcs.ts` spells it. */
internal enum class RefName(
  val wireName: String
) {
  HEAD("head"),
  BRANCH("branch"),
  REMOTE("remote"),
  TAG("tag")
}

internal data class LogRef(
  val name: String,
  val kind: RefName
)

internal data class LogCommit(
  val id: String,
  val parents: List<String>,
  val author: String,
  val email: String,
  val time: Long,
  val message: String,
  val refs: List<LogRef>
) {
  val subject: String get() = message.lineSequence().first()

  companion object {
    fun parseAll(answer: JsonValue): List<LogCommit> =
      answer.member(Field.COMMITS).itemsOrEmpty().mapNotNull { entry ->
        val id = entry.member(Field.ID).stringOrNull() ?: return@mapNotNull null
        LogCommit(
          id,
          entry.member(Field.PARENTS).stringsOrEmpty(),
          entry.member(Field.AUTHOR).stringOrNull().orEmpty(),
          entry.member(Field.EMAIL).stringOrNull().orEmpty(),
          entry.member(Field.TIME).doubleOrNull()?.toLong() ?: 0L,
          entry.member(Field.MESSAGE).stringOrNull().orEmpty(),
          entry.member(Field.REFS).itemsOrEmpty().mapNotNull(::refOf)
        )
      }

    private fun refOf(value: JsonValue): LogRef? {
      val name = value.member(Field.NAME).stringOrNull() ?: return null
      val type = value.member(Field.TYPE).stringOrNull()
      return LogRef(name, RefName.entries.firstOrNull { it.wireName == type } ?: return null)
    }
  }
}
