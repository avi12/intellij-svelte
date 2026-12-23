package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import java.awt.Insets

internal fun Insets.total(isRow: Boolean): Int = (left + right).takeIf { isRow } ?: (top + bottom)

/** Whether a margin of the axis takes the space that is left. */
internal val AxisMargins.isAutomatic: Boolean
  get() = isBeforeAuto || isAfterAuto
