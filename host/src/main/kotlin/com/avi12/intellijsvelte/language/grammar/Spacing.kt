package com.avi12.intellijsvelte.language.grammar

/** The spaces between two tokens on one line; null leaves what is written. */
internal fun spacesBetween(
  format: FormatRules,
  left: Int,
  right: Int
): Int? =
  when {
    right in format.noSpaceBefore || left in format.noSpaceAfter -> 0
    left in format.spaceAfter || right in format.spaceBefore -> 1
    else -> null
  }
