package com.avi12.intellijsvelte.language.grammar

internal const val NO_TOKEN = -1

private fun classOf(
  table: LexerTable,
  codePoint: Int
): Int {
  val found = table.intervalStarts.binarySearch(codePoint)
  // A miss answers `-(insertion point) - 1`, and the interval is the one before that point
  var interval = found
  val isBetween = found < 0
  if (isBetween) {
    interval = -found - 2
  }
  return table.intervalClasses[interval]
}

/** The longest token at [start], reading no further than [end]. It keeps no state between tokens. */
internal fun scanToken(
  table: LexerTable,
  text: CharSequence,
  start: Int,
  end: Int
): ScannedToken {
  var state = 0
  var offset = start
  var matched = NO_TOKEN
  var matchedEnd = start
  while (offset in start..<end) {
    val codePoint = Character.codePointAt(text, offset)
    state = table.transitions[state * table.classCount + classOf(table, codePoint)]
    val isStuck = state < 0
    if (isStuck) {
      break
    }
    offset = minOf(offset + Character.charCount(codePoint), end)
    val accepted = table.accepts[state]
    val isAccepting = accepted >= 0
    if (isAccepting) {
      matched = accepted
      matchedEnd = offset
    }
  }
  val isUnknown = matched == NO_TOKEN
  if (isUnknown) {
    val width = Character.charCount(Character.codePointAt(text, start))
    return ScannedToken(NO_TOKEN, minOf(start + width, end))
  }
  return ScannedToken(matched, matchedEnd)
}
