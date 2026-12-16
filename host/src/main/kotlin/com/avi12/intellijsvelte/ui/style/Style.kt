package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.motion.Animation
import com.avi12.intellijsvelte.ui.style.motion.Transitions
import kotlin.math.roundToInt

internal enum class Display(
  val wireName: String
) {
  BLOCK("block"),
  FLEX("flex"),
  GRID("grid"),
  NONE("none")
}

internal enum class Direction(
  val wireName: String
) {
  ROW("row"),
  COLUMN("column")
}

internal enum class Alignment(
  val wireName: String
) {
  START("start"),
  CENTER("center"),
  END("end"),
  STRETCH("stretch")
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
  val columnWeights: List<Double> = listOf(1.0),
  /** `grid-template-rows`: empty when the rows take what they need, the last one the spare height. */
  val rowWeights: List<Double> = emptyList(),
  val gridAreas: List<List<String>> = emptyList(),
  val wrap: Wrap = Wrap.NOWRAP,
  val placement: Placement = Placement(),
  val alignItems: Alignment = Alignment.STRETCH,
  val alignSelf: Alignment? = null,
  val justifyContent: Alignment = Alignment.START,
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
  /** The font file of an `@font-face` that names the family. */
  val fontFile: String? = null,
  /** What the element moves from when it first shows (`@starting-style`). */
  val startingStyle: Style? = null,
  /** The text a `::before` or `::after` generates. */
  val content: String? = null,
  val transitions: Transitions = Transitions(),
  val animation: Animation? = null,
  val parts: Map<Part, Style> = emptyMap()
) {
  /** What the stylesheets resolved for one part of the component, the default style when none did. */
  fun part(part: Part): Style = parts[part] ?: Style()

  val isHidden: Boolean
    get() = display == Display.NONE

  val hasFont: Boolean
    get() =
      listOf(fontWeight, fontSize, isItalic, fontFamily).any { it != null } || appearance.hasFontAttributes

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

      fun tracks(key: String) = json.member(key).itemsOrEmpty().mapNotNull { trackWeight(it.stringOrNull()) }
      val columns = tracks(StyleKey.GRID_COLUMNS)
      return Style(
        display = keyword(StyleKey.DISPLAY, Display.entries, Display::wireName, Display.BLOCK),
        direction = keyword(StyleKey.FLEX_DIRECTION, Direction.entries, Direction::wireName, Direction.ROW),
        grow = json.numberOr(StyleKey.FLEX_GROW, 0.0),
        shrink = json.numberOr(StyleKey.FLEX_SHRINK, 1.0),
        rowGap = int(StyleKey.ROW_GAP) ?: 0,
        columnGap = int(StyleKey.COLUMN_GAP) ?: 0,
        columnWeights = columns.ifEmpty { listOf(1.0) },
        rowWeights = tracks(StyleKey.GRID_ROWS),
        gridAreas = Placement.areasOf(json),
        wrap = Placement.wrapOf(json),
        placement = Placement.parse(json),
        alignItems = keyword(StyleKey.ALIGN_ITEMS, Alignment.entries, Alignment::wireName, Alignment.STRETCH),
        alignSelf = Alignment.entries.firstOrNull { it.wireName == json.member(StyleKey.ALIGN_SELF).stringOrNull() },
        justifyContent = keyword(StyleKey.JUSTIFY_CONTENT, Alignment.entries, Alignment::wireName, Alignment.START),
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
        cursor = Cursors.parse(json.member(StyleKey.CURSOR).stringOrNull()),
        content = json.member(StyleKey.CONTENT).stringOrNull(),
        fontFile = json.member(StyleKey.FONT_FILE).stringOrNull(),
        startingStyle = (json.member(StyleKey.STARTING_STYLE) as? JsonObject)?.let(::parse),
        transitions = Transitions.parse(json),
        animation = Animation.parse(json),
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

    // "2fr" is a weight of 2, "auto" takes only what it needs.
    private fun trackWeight(track: String?): Double? =
      when {
        track == null -> null
        track == "auto" -> 0.0
        track.endsWith("fr") -> track.removeSuffix("fr").toDoubleOrNull()
        else -> null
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
