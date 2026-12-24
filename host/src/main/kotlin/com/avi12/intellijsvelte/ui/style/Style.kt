package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.columns.ColumnStyle
import com.avi12.intellijsvelte.ui.style.columns.FlowStyle
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.gaps.GapRules
import com.avi12.intellijsvelte.ui.style.grid.GridStyle
import com.avi12.intellijsvelte.ui.style.motion.transition.Transitions
import com.avi12.intellijsvelte.ui.style.text.TextStyle
import kotlin.math.roundToInt

internal enum class Display(
  val wireName: String
) {
  BLOCK("block"),
  FLEX("flex"),
  GRID("grid"),
  GRID_LANES("grid-lanes"),

  /** No box of its own: its children are laid out in its place. */
  CONTENTS("contents"),
  TABLE("table"),
  TABLE_ROW_GROUP("table-row-group"),
  TABLE_HEADER_GROUP("table-header-group"),
  TABLE_FOOTER_GROUP("table-footer-group"),
  TABLE_ROW("table-row"),
  TABLE_CELL("table-cell"),
  TABLE_COLUMN("table-column"),
  TABLE_COLUMN_GROUP("table-column-group"),
  TABLE_CAPTION("table-caption"),
  NONE("none");

  /** Whether it holds rows of a table. */
  val isTableGroup: Boolean
    get() = this == TABLE_ROW_GROUP || this == TABLE_HEADER_GROUP || this == TABLE_FOOTER_GROUP

  /** Whether it only says something of a table's columns. */
  val isTableColumn: Boolean
    get() = this == TABLE_COLUMN || this == TABLE_COLUMN_GROUP

  companion object {
    /** What comes before the kind of a box that shares lines with its neighbours: `inline-flex`. */
    const val INLINE_PREFIX = "inline-"

    /** The kind of box a word names; a block for one this host does not know. */
    fun of(word: String?): Display {
      val kind = word?.removePrefix(INLINE_PREFIX)
      return entries.firstOrNull { it.wireName == kind } ?: BLOCK
    }
  }
}

internal enum class Direction(
  val wireName: String
) {
  ROW("row"),
  COLUMN("column"),
  ROW_REVERSE("row-reverse"),
  COLUMN_REVERSE("column-reverse"),
  ;

  val isRow: Boolean
    get() = this == ROW || this == ROW_REVERSE

  val isReverse: Boolean
    get() = this == ROW_REVERSE || this == COLUMN_REVERSE
}

internal enum class Alignment(
  val wireName: String
) {
  START("start"),
  CENTER("center"),
  END("end"),
  STRETCH("stretch"),
}

/** Pixels on each side, before the IDE's scale. */
internal data class Edges(
  val top: Int = 0,
  val right: Int = 0,
  val bottom: Int = 0,
  val left: Int = 0
)

/** What the stylesheets resolved for one element, as the `style` attribute carries it; sizes are CSS pixels. */
internal data class Style(
  val display: Display = Display.BLOCK,
  val direction: Direction = Direction.ROW,
  val grow: Double = 0.0,
  /** `flex-shrink`: 0 keeps the child's preferred length when its line is short. */
  val shrink: Double = 1.0,
  val rowGap: Int = 0,
  val columnGap: Int = 0,
  val grid: GridStyle = GridStyle(),
  val columns: ColumnStyle = ColumnStyle(),
  val flow: FlowStyle = FlowStyle(),
  val gapRules: GapRules = GapRules(),
  val wrap: Wrap = Wrap.NOWRAP,
  val placement: Placement = Placement(),
  val alignment: BoxAlignment = BoxAlignment(),
  val box: BoxStyle = BoxStyle(),
  val padding: Edges = Edges(),
  val margin: Edges = Edges(),
  val width: Int? = null,
  val widthPercent: Double? = null,
  val height: Int? = null,
  val minWidth: Int? = null,
  val minWidthPercent: Double? = null,
  val minHeight: Int? = null,
  val maxWidth: Int? = null,
  val maxWidthPercent: Double? = null,
  val maxHeight: Int? = null,
  val color: Int? = null,
  val backgroundColor: Int? = null,
  val fontWeight: Int? = null,
  val fontSize: Int? = null,
  val isItalic: Boolean? = null,
  val fontFamily: String? = null,
  val appearance: Appearance = Appearance(),
  val effects: Effects = Effects(),
  val cursor: CursorKind? = null,
  val interaction: Interaction = Interaction(),
  /** The font file of an `@font-face` that names the family. */
  val fontFile: String? = null,
  val text: TextStyle = TextStyle(),
  /** The text a `::before` or `::after` generates. */
  val content: String? = null,
  val transitions: Transitions = Transitions(),
  val parts: Map<Part, Style> = emptyMap()
) {
  /** What the stylesheets resolved for one part of the component, the default style when none did. */
  fun part(part: Part): Style = parts[part] ?: Style()

  val isHidden: Boolean
    get() = display == Display.NONE

  val hasFont: Boolean
    get() =
      listOf(fontWeight, fontSize, isItalic, fontFamily).any { it != null } || appearance.hasFontAttributes ||
        text.font.isSet

  val hasSize: Boolean
    get() = listOf(width, height, minWidth, minHeight, maxWidth, maxHeight).any { it != null } || hasWidthShare

  /** Whether a width, a minimum or a maximum is a share of the parent's, which the layout resolves. */
  val hasWidthShare: Boolean
    get() = listOf(widthPercent, minWidthPercent, maxWidthPercent).any { it != null }

  companion object {
    /** `JsonNull` (the attribute was removed) and a shape that is not an object both give the default style. */
    fun parse(json: JsonValue): Style {
      // A length the cascade resolved (25vh, 50%, 1.5em) is often fractional: rounded, not dropped
      fun int(key: String) = json.member(key).doubleOrNull()?.roundToInt()

      fun edges(prefix: String) =
        Edges(
          int("${prefix}Top") ?: 0,
          int("${prefix}Right") ?: 0,
          int("${prefix}Bottom") ?: 0,
          int("${prefix}Left") ?: 0
        )

      fun <T> keyword(
        key: String,
        values: Iterable<T>,
        name: (T) -> String,
        default: T
      ): T = values.firstOrNull { name(it) == json.member(key).stringOrNull() } ?: default

      return Style(
        display = Display.of(json.member(StyleKey.DISPLAY).stringOrNull()),
        direction = keyword(StyleKey.FLEX_DIRECTION, Direction.entries, Direction::wireName, Direction.ROW),
        grow = json.numberOr(StyleKey.FLEX_GROW, 0.0),
        shrink = json.numberOr(StyleKey.FLEX_SHRINK, 1.0),
        rowGap = int(StyleKey.ROW_GAP) ?: 0,
        columnGap = int(StyleKey.COLUMN_GAP) ?: 0,
        grid = GridStyle.parse(json),
        columns = ColumnStyle.parse(json),
        flow = FlowStyle.parse(json),
        gapRules = GapRules.parse(json),
        wrap = Placement.wrapOf(json),
        placement = Placement.parse(json),
        alignment = BoxAlignment.parse(json),
        box = BoxStyle.parse(json),
        padding = edges("padding"),
        margin = edges("margin"),
        width = int(StyleKey.WIDTH),
        widthPercent = json.member(StyleKey.WIDTH_PERCENT).doubleOrNull(),
        height = int(StyleKey.HEIGHT),
        minWidth = int(StyleKey.MIN_WIDTH),
        minWidthPercent = json.member(StyleKey.MIN_WIDTH_PERCENT).doubleOrNull(),
        minHeight = int(StyleKey.MIN_HEIGHT),
        maxWidth = int(StyleKey.MAX_WIDTH),
        maxWidthPercent = json.member(StyleKey.MAX_WIDTH_PERCENT).doubleOrNull(),
        maxHeight = int(StyleKey.MAX_HEIGHT),
        color = parseColor(json.member(StyleKey.COLOR).stringOrNull()),
        backgroundColor = parseColor(json.member(StyleKey.BACKGROUND_COLOR).stringOrNull()),
        fontWeight = int(StyleKey.FONT_WEIGHT),
        fontSize = int(StyleKey.FONT_SIZE),
        isItalic = json.member(StyleKey.FONT_STYLE).stringOrNull()?.let { it == "italic" },
        fontFamily = json.member(StyleKey.FONT_FAMILY).stringOrNull()?.takeIf { it.isNotBlank() },
        appearance = Appearance.parse(json),
        effects = Effects.parse(json),
        cursor = Cursors.parse(json.member(StyleKey.CURSOR)),
        interaction = Interaction.parse(json),
        content = json.member(StyleKey.CONTENT).stringOrNull(),
        fontFile = json.member(StyleKey.FONT_FILE).stringOrNull(),
        text = TextStyle.parse(json),
        transitions = Transitions.parse(json),
        parts = Part.entries.mapNotNull { part -> partOf(json, part) }.toMap()
      )
    }

    private fun partOf(
      json: JsonValue,
      part: Part
    ): Pair<Part, Style>? {
      val own = json.member(StyleKey.PARTS).member(part.wireName)
      if (own !is JsonObject) {
        return null
      }
      return part to parse(own)
    }

    /** `#rrggbb` or `#rrggbbaa` as ARGB, or null for anything else. */
    fun parseColor(text: String?): Int? {
      val match = COLOR.matchEntire(text ?: return null) ?: return null
      val rgb = match.groupValues[1].toInt(HEX_RADIX)
      val alpha = match.groupValues[2].takeIf { it.isNotEmpty() }?.toInt(HEX_RADIX) ?: OPAQUE
      return (alpha shl ALPHA_SHIFT) or rgb
    }

    private val COLOR = Regex("#([0-9a-f]{6})([0-9a-f]{2})?", RegexOption.IGNORE_CASE)
    private const val HEX_RADIX = 16
    private const val OPAQUE = 0xFF
    private const val ALPHA_SHIFT = 24
  }
}

private fun JsonValue.numberOr(
  key: String,
  default: Double
) = member(key).doubleOrNull() ?: default
