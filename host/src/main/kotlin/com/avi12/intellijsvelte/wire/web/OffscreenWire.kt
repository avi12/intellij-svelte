package com.avi12.intellijsvelte.wire.web

/** The messages of chrome.offscreen: mirrors `src/protocol/areas/web/offscreen.ts`. */
internal object OffscreenMessage {
  const val OPEN_OFFSCREEN_DOCUMENT = "openOffscreenDocument"
  const val CLOSE_OFFSCREEN_DOCUMENT = "closeOffscreenDocument"
  const val POST_OFFSCREEN_MESSAGE = "postOffscreenMessage"
  const val OFFSCREEN_MESSAGE = "offscreenMessage"
}

/** The member names of a page's messages that `Field` does not already have. */
internal object PageField {
  const val ALLOW = "allow"
}
