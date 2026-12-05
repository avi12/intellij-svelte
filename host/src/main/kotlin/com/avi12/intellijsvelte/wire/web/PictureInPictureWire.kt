package com.avi12.intellijsvelte.wire.web

/** The messages of documentPictureInPicture: mirrors `src/protocol/areas/web/picture-in-picture.ts`. */
internal object PictureInPictureMessage {
  const val OPEN_PICTURE_IN_PICTURE = "openPictureInPicture"
  const val CLOSE_PICTURE_IN_PICTURE = "closePictureInPicture"
  const val POST_PICTURE_IN_PICTURE_MESSAGE = "postPictureInPictureMessage"
  const val PICTURE_IN_PICTURE_EVENT = "pictureInPictureEvent"
}

/** The values of an event's `type`. */
internal enum class PictureInPictureEventName(
  val wireName: String
) {
  MESSAGE("message"),
  RESIZE("resize"),
  CLOSED("closed")
}
