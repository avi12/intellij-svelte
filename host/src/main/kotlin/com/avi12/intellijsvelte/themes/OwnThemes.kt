package com.avi12.intellijsvelte.themes

/** The ids of the themes a plugin makes, from the values the build writes: one list of ids per kind, comma separated. */
internal fun ownThemeIds(values: List<String?>): Set<String> =
  values.flatMap { it.orEmpty().split(',') }.filter { it.isNotEmpty() }.toSet()
