package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** `reading-flow`: the order Tab goes through a panel's children in. */
internal enum class ReadingFlow(
  val wireName: String
) {
  /** The IDE's own: by where they are. */
  NORMAL("normal"),
  SOURCE_ORDER("source-order"),
  FLEX_VISUAL("flex-visual"),
  FLEX_FLOW("flex-flow"),
  GRID_ROWS("grid-rows"),
  GRID_COLUMNS("grid-columns"),
  GRID_ORDER("grid-order")
}

/** What the stylesheets say of the order an element's children, and it among its neighbours, are read in. */
internal data class ReadingOrder(
  val flow: ReadingFlow = ReadingFlow.NORMAL,
  /** `reading-order`: the lowest comes first, whatever the flow of the panel says. */
  val rank: Int = 0
) {
  companion object {
    fun parse(json: JsonValue): ReadingOrder {
      val flow = json.member(StyleKey.READING_FLOW).stringOrNull()
      return ReadingOrder(
        ReadingFlow.entries.firstOrNull { it.wireName == flow } ?: ReadingFlow.NORMAL,
        json.member(StyleKey.READING_ORDER).intOrNull() ?: 0
      )
    }
  }
}
