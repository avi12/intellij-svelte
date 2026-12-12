package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
import com.intellij.util.ui.JBUI
import java.awt.GridBagConstraints
import java.awt.Insets

internal fun Cell.toConstraints(): GridBagConstraints {
  val constraints = GridBagConstraints()
  constraints.gridx = column
  constraints.gridy = row
  constraints.gridwidth = columnSpan
  constraints.gridheight = rowSpan
  constraints.weightx = weightX
  constraints.weighty = weightY
  constraints.fill =
    when (fill) {
      CellFill.NONE -> GridBagConstraints.NONE
      CellFill.HORIZONTAL -> GridBagConstraints.HORIZONTAL
      CellFill.VERTICAL -> GridBagConstraints.VERTICAL
      CellFill.BOTH -> GridBagConstraints.BOTH
    }
  constraints.anchor = anchor.toGridBagAnchor()
  constraints.insets = JBUI.insets(insets.top, insets.left, insets.bottom, insets.right)
  if (isOutOfFlow) {
    // Insets that more than cancel its size: the grid makes no room for it
    constraints.insets = Insets(-OUT_OF_FLOW_ROOM, -OUT_OF_FLOW_ROOM, -OUT_OF_FLOW_ROOM, -OUT_OF_FLOW_ROOM)
  }
  return constraints
}

private const val OUT_OF_FLOW_ROOM = 1_000_000

// A stretch has already filled the cell; where it would sit otherwise is the start.
private fun CellAnchor.toGridBagAnchor(): Int =
  when (vertical.orStart()) {
    Alignment.START -> startRow(horizontal.orStart())
    Alignment.CENTER -> centerRow(horizontal.orStart())
    else -> endRow(horizontal.orStart())
  }

private fun Alignment.orStart() = Alignment.START.takeIf { this == Alignment.STRETCH } ?: this

private fun startRow(horizontal: Alignment) =
  when (horizontal) {
    Alignment.START -> GridBagConstraints.FIRST_LINE_START
    Alignment.CENTER -> GridBagConstraints.PAGE_START
    else -> GridBagConstraints.FIRST_LINE_END
  }

private fun centerRow(horizontal: Alignment) =
  when (horizontal) {
    Alignment.START -> GridBagConstraints.LINE_START
    Alignment.CENTER -> GridBagConstraints.CENTER
    else -> GridBagConstraints.LINE_END
  }

private fun endRow(horizontal: Alignment) =
  when (horizontal) {
    Alignment.START -> GridBagConstraints.LAST_LINE_START
    Alignment.CENTER -> GridBagConstraints.PAGE_END
    else -> GridBagConstraints.LAST_LINE_END
  }
