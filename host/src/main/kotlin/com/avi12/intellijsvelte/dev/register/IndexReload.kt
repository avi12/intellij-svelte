package com.avi12.intellijsvelte.dev.register

/**
 * Makes the IDE read its list of file-based indexes again: it does so only as a plugin loads or unloads, so a
 * development run that registers an index itself has to ask. The platform offers that only through internal API, so
 * the class that does is compiled into development runs alone (`dev/internal`).
 */
internal interface IndexReload {
  /** Runs [change] with indexing off. On the UI thread, outside a write action. */
  fun around(change: () -> ApplyOutcome): ApplyOutcome
}

private val indexReload: IndexReload by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalIndexReload")
    .getDeclaredConstructor()
    .newInstance() as IndexReload
}

/** The IDE's indexes are off while one of them changes, and on again once [apply] has read the new settings. */
internal fun reloadingIndexes(
  isIndexChange: Boolean,
  apply: () -> ApplyOutcome
): ApplyOutcome {
  if (!isIndexChange) {
    return apply()
  }
  return indexReload.around(apply)
}
