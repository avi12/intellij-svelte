package com.avi12.intellijsvelte.wire.web

/** The messages of navigator.mediaDevices: mirrors `src/protocol/areas/web/media.ts`. */
internal object MediaMessage {
  const val LIST_MEDIA_DEVICES = "listMediaDevices"
  const val CHOOSE_MEDIA_SOURCE = "chooseMediaSource"
  const val CAPTURE_DISPLAY = "captureDisplay"
}

/** The member names of those messages that `Field` does not already have. */
internal object MediaField {
  const val SOURCE_ID = "sourceId"
}

/** The values of a source's and a device's `kind`. */
internal object MediaKind {
  const val DISPLAY = "display"
  const val AUDIO_INPUT = "audioinput"
  const val AUDIO_OUTPUT = "audiooutput"
}
