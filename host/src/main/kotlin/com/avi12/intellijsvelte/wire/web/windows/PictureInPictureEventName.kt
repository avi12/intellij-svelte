package com.avi12.intellijsvelte.wire.web.windows

/** The values of an event's `type`. */
internal enum class PictureInPictureEventName(
  val wireName: String
) {
  MESSAGE("message"),
  RESIZE("resize"),
  CLOSED("closed")
}
