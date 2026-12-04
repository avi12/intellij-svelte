package com.avi12.intellijsvelte.dev.compat

/** What adding the new items came to. */
internal data class Addition<T>(
  /** The new ones that did not register. */
  val failures: List<Pair<T, Throwable>>,
  /** The failure that says this build differs, when everything was undone because of it. */
  val buildChange: Throwable? = null,
  /** The old ones that could not be put back. */
  val lost: List<Pair<T, Throwable>> = emptyList()
)

/**
 * Adds [added]. When one fails because this build differs, takes every new one out again and puts [removed] back,
 * so that nothing is left half applied.
 *
 * @param add Registers one, answering why it could not.
 */
internal fun <T> addOrUndo(
  added: List<T>,
  removed: List<T>,
  add: (T) -> Throwable?,
  remove: (T) -> Unit
): Addition<T> {
  val failures = added.mapNotNull { item -> add(item)?.let { item to it } }
  val buildChange = failures.firstOrNull { (_, failure) -> isBuildChange(failure) }?.second
  val isSameBuild = buildChange == null
  if (isSameBuild) {
    return Addition(failures)
  }
  added.forEach(remove)
  val lost = removed.mapNotNull { item -> add(item)?.let { item to it } }
  return Addition(failures, buildChange, lost)
}
