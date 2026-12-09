package com.avi12.intellijsvelte.insight

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** One signature as the popup draws it, and where its parameters are in [label]. */
internal data class Signature(
  val label: String,
  val parameters: List<IntRange>
) {
  /** The part of [label] to draw in bold, empty past the last parameter. */
  fun highlight(parameter: Int): IntRange = parameters.getOrNull(parameter) ?: IntRange.EMPTY
}

/** What the app said about the call at the caret; [signatures] has the active one first. */
internal data class SignatureHelp(
  val signatures: List<Signature>,
  val start: Int,
  val activeParameter: Int
) {
  companion object {
    /** Reads the answer to `signatureHelp`; null outside a call. [offset] stands for a missing start. */
    fun parse(
      answer: JsonValue,
      offset: Int
    ): SignatureHelp? {
      val signatures = answer.member(Field.SIGNATURES).itemsOrEmpty().mapNotNull(::signatureOf)
      if (signatures.isEmpty()) {
        return null
      }
      val active = answer.member(Field.ACTIVE_SIGNATURE).intOrNull() ?: 0
      val first = signatures.getOrNull(active) ?: signatures.first()
      val start = answer.member(Field.START).intOrNull()?.coerceIn(0, offset) ?: offset
      return SignatureHelp(
        listOf(first) + signatures.filterNot { it === first },
        start,
        answer.member(Field.ACTIVE_PARAMETER).intOrNull() ?: 0
      )
    }

    private fun signatureOf(value: JsonValue): Signature? {
      val label = value.member(Field.LABEL).stringOrNull() ?: return null
      return Signature(label, rangesOf(label, value.member(Field.PARAMETERS).stringsOrEmpty()))
    }

    /** Finds each parameter after the one before it, so two of the same name are told apart. */
    private fun rangesOf(
      label: String,
      parameters: List<String>
    ): List<IntRange> {
      var from = label.indexOf('(') + 1
      return parameters.map { parameter ->
        val at = label.indexOf(parameter, from)
        val isFound = at >= 0
        if (!isFound) {
          return@map IntRange.EMPTY
        }
        from = at + parameter.length
        at until from
      }
    }
  }
}
