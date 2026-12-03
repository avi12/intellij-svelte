package com.avi12.intellijsvelte.audio

/** What the app can ask of a speaker line besides writing to it; `wire` is how it spells it. */
internal enum class OutputCommand(
  val wire: String
) {
  FLUSH("flush"),
  PAUSE("pause"),
  RESUME("resume")
}
