package com.avi12.intellijsvelte.language.grammar

/** One token of a text: its index in the tables, or [NO_TOKEN] for a character no token starts with. */
internal data class ScannedToken(
  val token: Int,
  val end: Int
)
