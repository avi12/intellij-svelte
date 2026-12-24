package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import kotlin.math.roundToInt

/** What the stylesheets say of a `display: table` panel and what is in it. */
internal data class TableStyle(
  /** The space between the cells, in CSS pixels; none between ones that share their borders. */
  val spacingAcross: Int = 0,
  val spacingDown: Int = 0,
  /** `border-collapse: collapse`: neighbours share the border between them. */
  val isCollapsed: Boolean = false,
  val isCaptionBelow: Boolean = false,
  /** `empty-cells: hide`. */
  val isEmptyHidden: Boolean = false,
  /** `table-layout: fixed`: the first row alone gives the columns their widths. */
  val isFixed: Boolean = false
) {
  companion object {
    private const val COLLAPSE = "collapse"
    private const val BOTTOM = "bottom"
    private const val HIDE = "hide"
    private const val FIXED = "fixed"

    fun parse(json: JsonValue): TableStyle {
      fun isSaid(
        key: String,
        word: String
      ) = json.member(key).stringOrNull() == word

      fun spacing(key: String) = json.member(key).doubleOrNull()?.roundToInt() ?: 0

      return TableStyle(
        spacingAcross = spacing(StyleKey.BORDER_SPACING_X),
        spacingDown = spacing(StyleKey.BORDER_SPACING_Y),
        isCollapsed = isSaid(StyleKey.BORDER_COLLAPSE, COLLAPSE),
        isCaptionBelow = isSaid(StyleKey.CAPTION_SIDE, BOTTOM),
        isEmptyHidden = isSaid(StyleKey.EMPTY_CELLS, HIDE),
        isFixed = isSaid(StyleKey.TABLE_LAYOUT, FIXED)
      )
    }
  }
}
