package com.avi12.intellijsvelte.wire.web.runtime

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
