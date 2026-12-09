package com.avi12.intellijsvelte.ui.interaction

/** `DropPosition` of `src/protocol/names/widget-events.ts`. */
internal enum class DropPosition(
  val wireName: String
) {
  BEFORE("before"),
  ON("on"),
  AFTER("after")
}

internal const val FILES_TYPE = "Files"
internal const val TEXT_TYPE = "text/plain"
internal const val URI_LIST_TYPE = "text/uri-list"

private const val EDGE_PARTS = 4

/** The top quarter of an item is before it, the bottom quarter after it, and the rest on it. */
internal fun dropPositionAt(
  y: Int,
  itemTop: Int,
  itemHeight: Int
): DropPosition {
  val edge = itemHeight / EDGE_PARTS
  val offset = y - itemTop
  return when {
    offset < edge -> DropPosition.BEFORE
    offset >= itemHeight - edge -> DropPosition.AFTER
    else -> DropPosition.ON
  }
}

/** Whether a target taking [accepted] takes a drag that offers [offered]. */
internal fun isDropAccepted(
  accepted: Set<String>,
  offered: Set<String>
): Boolean = accepted.any { it in offered }

/** The addresses of a `text/uri-list`, without its comment lines. */
internal fun urisIn(uriList: String): List<String> =
  uriList.lines().map { it.trim() }.filter { it.isNotEmpty() && !it.startsWith('#') }
