package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.fields.FieldSizing
import com.avi12.intellijsvelte.ui.style.length.Length

private const val NO_SHARE = "0%"
private const val WHOLE = 100.0

/** The basis of `flex: 1`: none of the panel's room, and so the content's size while that room is not known. */
private val SHARE_OF_NOTHING: Size = Size.Fixed(Length.Sum(listOf(0.0 to Length.Linear(0.0, percent = WHOLE))))

private fun basisOf(json: JsonValue): Size? =
  SHARE_OF_NOTHING.takeIf { json.stringOrNull() == NO_SHARE } ?: Size.parse(json)

/** The sizes of an axis that are not plain pixels, null for one that is or that is not set. */
internal data class AxisSizes(
  val preferred: Size? = null,
  val least: Size? = null,
  val most: Size? = null
)

/** `visibility`: a hidden element keeps its room, a collapsed one in a flex panel or a table gives it up. */
internal enum class Visibility(
  val wireName: String
) {
  VISIBLE("visible"),
  HIDDEN("hidden"),
  COLLAPSE("collapse")
}

/** The sides `margin-trim` takes the outer margins of the first and the last child off. */
internal enum class TrimmedSide(
  val wireName: String
) {
  BLOCK_START("block-start"),
  BLOCK_END("block-end"),
  INLINE_START("inline-start"),
  INLINE_END("inline-end")
}

/** What the stylesheets say of an element's box beyond the pixels [Style] holds itself. */
internal data class BoxStyle(
  val width: AxisSizes = AxisSizes(),
  val height: AxisSizes = AxisSizes(),
  val flexBasis: Size? = null,
  /** Width over height, for the side the style leaves to the layout. */
  val aspectRatio: Double? = null,
  /** `box-sizing: content-box`: the sizes leave the padding and the border out. */
  val isContentBox: Boolean = false,
  /** The margins that are `auto` or need the panel's width; null where [Style.margin] says it all. */
  val margin: BySide<Size?> = NO_SIDES,
  /** The paddings that need the panel's width. */
  val padding: BySide<Size?> = NO_SIDES,
  val rowGap: Length? = null,
  val columnGap: Length? = null,
  /** `display: inline-…`: the element flows with its neighbours in lines of a block panel. */
  val isInline: Boolean = false,
  /** `direction: rtl`: what starts a line is at its right. */
  val isRightToLeft: Boolean = false,
  val visibility: Visibility = Visibility.VISIBLE,
  val marginTrim: Set<TrimmedSide> = emptySet(),
  val fieldSizing: FieldSizing? = null,
  val overflow: Overflow = Overflow(),
  val containment: Containment = Containment(),
  val reading: ReadingOrder = ReadingOrder(),
  val table: TableStyle = TableStyle()
) {
  /** Whether the element's own box does not show; something in it may. */
  val isInvisible: Boolean
    get() = visibility != Visibility.VISIBLE

  companion object {
    private const val CONTENT_BOX = "content-box"
    private const val RIGHT_TO_LEFT = "rtl"

    fun parse(json: JsonValue): BoxStyle {
      // A number of pixels is the style's own field, which a transition can move
      fun size(key: String) = (json.member(key) as? JsonString)?.let(Size::parse)

      fun gap(key: String) = (json.member(key) as? JsonString)?.let(Length::of)

      fun sides(prefix: String) =
        BySide(size("${prefix}Top"), size("${prefix}Right"), size("${prefix}Bottom"), size("${prefix}Left"))

      val trimmed =
        json
          .member(StyleKey.MARGIN_TRIM)
          .stringOrNull()
          ?.split(' ')
          .orEmpty()
      val visibility = json.member(StyleKey.VISIBILITY).stringOrNull()
      return BoxStyle(
        width = AxisSizes(size(StyleKey.WIDTH), size(StyleKey.MIN_WIDTH), size(StyleKey.MAX_WIDTH)),
        height = AxisSizes(size(StyleKey.HEIGHT), size(StyleKey.MIN_HEIGHT), size(StyleKey.MAX_HEIGHT)),
        flexBasis = basisOf(json.member(StyleKey.FLEX_BASIS)),
        aspectRatio = json.member(StyleKey.ASPECT_RATIO).doubleOrNull()?.takeIf { it > 0 },
        isContentBox = json.member(StyleKey.BOX_SIZING).stringOrNull() == CONTENT_BOX,
        margin = sides("margin"),
        padding = sides("padding"),
        rowGap = gap(StyleKey.ROW_GAP),
        columnGap = gap(StyleKey.COLUMN_GAP),
        isRightToLeft = json.member(StyleKey.DIRECTION).stringOrNull() == RIGHT_TO_LEFT,
        isInline =
          json
            .member(StyleKey.DISPLAY)
            .stringOrNull()
            .orEmpty()
            .startsWith(Display.INLINE_PREFIX),
        visibility = Visibility.entries.firstOrNull { it.wireName == visibility } ?: Visibility.VISIBLE,
        marginTrim = TrimmedSide.entries.filter { it.wireName in trimmed }.toSet(),
        fieldSizing =
          FieldSizing.entries.firstOrNull { it.wireName == json.member(StyleKey.FIELD_SIZING).stringOrNull() },
        overflow = Overflow.parse(json),
        containment = Containment.parse(json),
        reading = ReadingOrder.parse(json),
        table = TableStyle.parse(json)
      )
    }
  }
}

private val NO_SIDES = BySide<Size?>(null, null, null, null)

/** Whether the width is more than a number of pixels, which gives way when a panel is narrower: a share, or a content's. */
internal val Style.isWidthFirm: Boolean
  get() = widthPercent != null || (box.width.preferred ?: Size.Auto) != Size.Auto

/** Whether no height is set, so a panel may stretch it. */
internal val Style.isHeightOpen: Boolean
  get() = height == null && (box.height.preferred ?: Size.Auto) == Size.Auto

/** Whether the children stand side by side, so their panel's height is what they stretch to. */
internal val Style.isFlexRow: Boolean
  get() = display == Display.FLEX && direction.isRow

internal val Style.hasNegativeMargin: Boolean
  get() = minOf(minOf(margin.top, margin.right), minOf(margin.bottom, margin.left)) < 0
