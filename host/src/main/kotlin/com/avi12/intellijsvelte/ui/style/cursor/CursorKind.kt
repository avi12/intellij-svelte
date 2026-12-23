package com.avi12.intellijsvelte.ui.style.cursor

import java.awt.Cursor

/**
 * The mouse cursors a stylesheet can ask for, by their CSS name, each with the closest AWT cursor. One that AWT has
 * nothing like is drawn, and [awtType] stands in for it where the system takes no drawn cursor.
 */
internal enum class CursorKind(
  val wireName: String,
  val awtType: Int,
  /** The point of the drawing that clicks, on its grid of 16; null when AWT's own cursor is shown. */
  val hotSpot: HotSpot? = null
) {
  DEFAULT("default", Cursor.DEFAULT_CURSOR),
  NONE("none", Cursor.DEFAULT_CURSOR, HotSpot.CORNER),
  CONTEXT_MENU("context-menu", Cursor.DEFAULT_CURSOR, HotSpot.ARROW),
  HELP("help", Cursor.DEFAULT_CURSOR, HotSpot.ARROW),
  POINTER("pointer", Cursor.HAND_CURSOR),
  PROGRESS("progress", Cursor.WAIT_CURSOR, HotSpot.ARROW),
  WAIT("wait", Cursor.WAIT_CURSOR),
  CELL("cell", Cursor.CROSSHAIR_CURSOR, HotSpot.MIDDLE),
  CROSSHAIR("crosshair", Cursor.CROSSHAIR_CURSOR),
  TEXT("text", Cursor.TEXT_CURSOR),
  VERTICAL_TEXT("vertical-text", Cursor.TEXT_CURSOR, HotSpot.MIDDLE),
  ALIAS("alias", Cursor.DEFAULT_CURSOR, HotSpot.ARROW),
  COPY("copy", Cursor.DEFAULT_CURSOR, HotSpot.ARROW),
  MOVE("move", Cursor.MOVE_CURSOR),
  NO_DROP("no-drop", Cursor.DEFAULT_CURSOR, HotSpot.ARROW),
  NOT_ALLOWED("not-allowed", Cursor.DEFAULT_CURSOR, HotSpot.MIDDLE),
  GRAB("grab", Cursor.HAND_CURSOR, HotSpot.MIDDLE),
  GRABBING("grabbing", Cursor.MOVE_CURSOR, HotSpot.MIDDLE),
  ALL_SCROLL("all-scroll", Cursor.MOVE_CURSOR, HotSpot.MIDDLE),
  COL_RESIZE("col-resize", Cursor.E_RESIZE_CURSOR, HotSpot.MIDDLE),
  ROW_RESIZE("row-resize", Cursor.N_RESIZE_CURSOR, HotSpot.MIDDLE),
  N_RESIZE("n-resize", Cursor.N_RESIZE_CURSOR),
  E_RESIZE("e-resize", Cursor.E_RESIZE_CURSOR),
  S_RESIZE("s-resize", Cursor.S_RESIZE_CURSOR),
  W_RESIZE("w-resize", Cursor.W_RESIZE_CURSOR),
  NE_RESIZE("ne-resize", Cursor.NE_RESIZE_CURSOR),
  NW_RESIZE("nw-resize", Cursor.NW_RESIZE_CURSOR),
  SE_RESIZE("se-resize", Cursor.SE_RESIZE_CURSOR),
  SW_RESIZE("sw-resize", Cursor.SW_RESIZE_CURSOR),
  EW_RESIZE("ew-resize", Cursor.E_RESIZE_CURSOR, HotSpot.MIDDLE),
  NS_RESIZE("ns-resize", Cursor.N_RESIZE_CURSOR, HotSpot.MIDDLE),
  NESW_RESIZE("nesw-resize", Cursor.NE_RESIZE_CURSOR, HotSpot.MIDDLE),
  NWSE_RESIZE("nwse-resize", Cursor.NW_RESIZE_CURSOR, HotSpot.MIDDLE),
  ZOOM_IN("zoom-in", Cursor.CROSSHAIR_CURSOR, HotSpot.LENS),
  ZOOM_OUT("zoom-out", Cursor.CROSSHAIR_CURSOR, HotSpot.LENS)
}

/** Where on a drawing's grid of 16 a cursor clicks. */
internal enum class HotSpot(
  val x: Double,
  val y: Double
) {
  CORNER(0.0, 0.0),
  ARROW(3.1, 1.6),
  MIDDLE(8.0, 8.0),
  LENS(6.8, 6.8)
}
