package com.avi12.intellijsvelte.surround

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.editor.Document

/** A text a surround answer adds elsewhere in the file, such as the `<script>` import of the component. */
internal data class SurroundInsertion(
  val offset: Int,
  val text: String
) {
  companion object {
    /** The insertions of the app's answer, in the order of the file; malformed ones are left out. */
    fun parseAll(answer: JsonValue): List<SurroundInsertion> =
      answer
        .member(Field.INSERTIONS)
        .itemsOrEmpty()
        .mapNotNull { item ->
          val offset = item.member(Field.OFFSET).intOrNull() ?: return@mapNotNull null
          val text = item.member(Field.TEXT).stringOrNull() ?: return@mapNotNull null
          SurroundInsertion(offset, text.replace("\r\n", "\n"))
        }.sortedBy { it.offset }

    /**
     * Writes [insertions] into [document], last offset first so each offset still names the place the app meant;
     * returns how many characters went in before [offset], which moves a caret that lies after them.
     */
    fun apply(
      document: Document,
      insertions: List<SurroundInsertion>,
      offset: Int
    ): Int {
      insertions.asReversed().forEach { document.insertString(it.offset, it.text) }
      return insertions.filter { it.offset <= offset }.sumOf { it.text.length }
    }
  }
}
