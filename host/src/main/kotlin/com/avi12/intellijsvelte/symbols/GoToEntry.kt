package com.avi12.intellijsvelte.symbols

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** Which of the IDE's Go to lists an entry is in; [wire] is how the app spells it (`GoTo` in TypeScript). */
internal enum class GoToList(
  val wire: String
) {
  SYMBOL("symbol"),
  CLASS("class"),
  FILE("file")
}

/** One name the app knows, and the place it leads to. */
internal data class GoToEntry(
  private val symbolName: String,
  val path: String,
  val start: Int,
  val goTo: GoToList,
  val container: String? = null,
  val icon: JsonValue? = null
) {
  /** What the user types to find it: a file goes by its own name, as in the IDE's Go to File. */
  val name: String
    get() {
      val isFile = goTo == GoToList.FILE
      return when {
        isFile -> path.substringAfterLast('/')
        else -> symbolName
      }
    }

  companion object {
    /** Reads the answer to `workspaceSymbols`; an entry with no name or path, or of an unknown list, is dropped. */
    fun parseAll(answer: JsonValue): List<GoToEntry> = answer.itemsOrEmpty().mapNotNull(::parse)

    private fun parse(value: JsonValue): GoToEntry? {
      val name = value.member(Field.NAME).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val path = value.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val spelled = value.member(Field.GO_TO).stringOrNull() ?: GoToList.SYMBOL.wire
      val goTo = GoToList.entries.firstOrNull { it.wire == spelled } ?: return null
      return GoToEntry(
        name,
        path,
        value.member(Field.START).intOrNull()?.coerceAtLeast(0) ?: 0,
        goTo,
        value.member(Field.CONTAINER).stringOrNull(),
        value.member(Field.ICON)
      )
    }
  }
}
