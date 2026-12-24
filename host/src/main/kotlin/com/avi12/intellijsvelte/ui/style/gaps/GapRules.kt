package com.avi12.intellijsvelte.ui.style.gaps

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.length.Length

/** One value for each gap in turn: a list that starts over, or one whose middle `repeat(auto, ...)` fills. */
internal data class GapValues(
  private val before: List<JsonValue> = emptyList(),
  private val repeated: List<JsonValue> = emptyList(),
  private val after: List<JsonValue> = emptyList()
) {
  fun any(isWanted: (JsonValue) -> Boolean): Boolean = (before + repeated + after).any(isWanted)

  /** The value for the gap at [index] of [count]. */
  fun at(
    index: Int,
    count: Int
  ): JsonValue? {
    val fromEnd = index - (count - after.size)
    return when {
      index in before.indices -> before[index]
      fromEnd in after.indices -> after[fromEnd]
      repeated.isEmpty() -> null
      else -> repeated[(index - before.size) % repeated.size]
    }
  }

  companion object {
    fun parse(json: JsonValue): GapValues {
      fun list(name: String) = json.member(name).itemsOrEmpty()
      return GapValues(list("before"), list("repeat").ifEmpty { json.itemsOrEmpty() }, list("after"))
    }
  }
}

/** Where the line in a gap is interrupted. */
internal enum class GapBreak(
  val wireName: String
) {
  /** As the kind of panel has it. */
  NORMAL("normal"),
  NONE("none"),
  INTERSECTION("intersection");

  companion object {
    fun of(json: JsonValue): GapBreak {
      val written = json.stringOrNull()
      return entries.firstOrNull { it.wireName == written } ?: NORMAL
    }
  }
}

/** Beside which cells a line is drawn. */
internal enum class GapVisibility(
  val wireName: String
) {
  NORMAL("normal"),
  ALL("all"),
  AROUND("around"),
  BETWEEN("between");

  companion object {
    fun of(json: JsonValue): GapVisibility {
      val written = json.stringOrNull()
      return entries.firstOrNull { it.wireName == written } ?: NORMAL
    }
  }
}

/** How far a line stops short of its end. */
internal sealed interface GapInset {
  data class By(
    val length: Length
  ) : GapInset

  /** Into the gap it meets, as far as the line there. */
  data object OverlapJoin : GapInset

  companion object {
    val NONE: GapInset = By(Length.Linear(0.0))

    fun parse(json: JsonValue): GapInset =
      OverlapJoin.takeIf { json.stringOrNull() == "overlap-join" } ?: Length.of(json)?.let(::By) ?: NONE
  }
}

/** The insets of one end of a line: at a cap nothing meets it, at a junction another line does. */
internal data class EndInsets(
  val cap: GapInset = GapInset.NONE,
  val junction: GapInset = GapInset.NONE
)

/** The lines between the columns of a panel, or between its rows. */
internal data class GapRule(
  val widths: GapValues = GapValues(),
  val styles: GapValues = GapValues(),
  val colors: GapValues = GapValues(),
  val breaks: GapBreak = GapBreak.NORMAL,
  val visibility: GapVisibility = GapVisibility.NORMAL,
  val start: EndInsets = EndInsets(),
  val end: EndInsets = EndInsets()
) {
  val isDrawn: Boolean
    get() = styles.any { it.stringOrNull() !in UNDRAWN }

  /** How thick the line in the gap at [index] of [count] is, in CSS pixels; 0 for one that is not drawn. */
  fun widthAt(
    index: Int,
    count: Int
  ): Double {
    val isDrawnHere = styles.at(index, count)?.stringOrNull() !in UNDRAWN
    return (widths.at(index, count)?.doubleOrNull() ?: MEDIUM).takeIf { isDrawnHere } ?: 0.0
  }

  companion object {
    private val UNDRAWN = setOf("none", "hidden", null)
    private const val MEDIUM = 3.0

    fun columns(json: JsonValue) =
      GapRule(
        widths = GapValues.parse(json.member(StyleKey.COLUMN_RULE_WIDTH)),
        styles = GapValues.parse(json.member(StyleKey.COLUMN_RULE_STYLE)),
        colors = GapValues.parse(json.member(StyleKey.COLUMN_RULE_COLOR)),
        breaks = GapBreak.of(json.member(StyleKey.COLUMN_RULE_BREAK)),
        visibility = GapVisibility.of(json.member(StyleKey.COLUMN_RULE_VISIBILITY)),
        start =
          EndInsets(
            GapInset.parse(json.member(StyleKey.COLUMN_RULE_INSET_CAP_START)),
            GapInset.parse(json.member(StyleKey.COLUMN_RULE_INSET_JUNCTION_START))
          ),
        end =
          EndInsets(
            GapInset.parse(json.member(StyleKey.COLUMN_RULE_INSET_CAP_END)),
            GapInset.parse(json.member(StyleKey.COLUMN_RULE_INSET_JUNCTION_END))
          )
      )

    fun rows(json: JsonValue) =
      GapRule(
        widths = GapValues.parse(json.member(StyleKey.ROW_RULE_WIDTH)),
        styles = GapValues.parse(json.member(StyleKey.ROW_RULE_STYLE)),
        colors = GapValues.parse(json.member(StyleKey.ROW_RULE_COLOR)),
        breaks = GapBreak.of(json.member(StyleKey.ROW_RULE_BREAK)),
        visibility = GapVisibility.of(json.member(StyleKey.ROW_RULE_VISIBILITY)),
        start =
          EndInsets(
            GapInset.parse(json.member(StyleKey.ROW_RULE_INSET_CAP_START)),
            GapInset.parse(json.member(StyleKey.ROW_RULE_INSET_JUNCTION_START))
          ),
        end =
          EndInsets(
            GapInset.parse(json.member(StyleKey.ROW_RULE_INSET_CAP_END)),
            GapInset.parse(json.member(StyleKey.ROW_RULE_INSET_JUNCTION_END))
          )
      )
  }
}

/** The lines a panel draws in its gaps. */
internal data class GapRules(
  val columns: GapRule = GapRule(),
  val rows: GapRule = GapRule(),
  /** `rule-overlap: column-over-row`. */
  val isColumnOnTop: Boolean = false
) {
  val isDrawn: Boolean
    get() = columns.isDrawn || rows.isDrawn

  companion object {
    fun parse(json: JsonValue) =
      GapRules(
        columns = GapRule.columns(json),
        rows = GapRule.rows(json),
        isColumnOnTop = json.member(StyleKey.RULE_OVERLAP).stringOrNull() == "column-over-row"
      )
  }
}
