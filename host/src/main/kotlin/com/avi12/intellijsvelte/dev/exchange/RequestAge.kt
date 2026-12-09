package com.avi12.intellijsvelte.dev.exchange

/**
 * Whether a request was written before this IDE started: the exchange folder outlives a run, and an IDE already starts
 * with what was built, so neither its changes nor its notice are for it. Both times are milliseconds since the epoch.
 */
internal fun isLeftOver(
  stamp: Long,
  ideStarted: Long
): Boolean = stamp < ideStarted
