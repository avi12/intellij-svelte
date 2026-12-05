package com.avi12.intellijsvelte.wire.web

/** The message of getScreenDetails: mirrors `src/protocol/areas/web/screens.ts`. */
internal object ScreensMessage {
  const val READ_SCREENS = "readScreens"
}

/** The member names of its answer that `Field` does not already have. */
internal object ScreensField {
  const val SCREENS = "screens"
  const val CURRENT_INDEX = "currentIndex"
  const val LEFT = "left"
  const val TOP = "top"
  const val AVAIL_LEFT = "availLeft"
  const val AVAIL_TOP = "availTop"
  const val AVAIL_WIDTH = "availWidth"
  const val AVAIL_HEIGHT = "availHeight"
  const val COLOR_DEPTH = "colorDepth"
  const val DEVICE_PIXEL_RATIO = "devicePixelRatio"
  const val IS_PRIMARY = "isPrimary"
}
