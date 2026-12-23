package com.avi12.intellijsvelte.capabilities

import com.intellij.openapi.Disposable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.time.Duration
import kotlin.time.TimeSource

/**
 * Whether a project has a capability, or [missing] says why not.
 *
 * @property revision How often that changed before: of two states the app keeps the later one.
 * @property arrivals How often the project got it after it lacked it: an answer given before the last time may be one
 *   that could not look.
 */
internal data class CapabilityState(
  val missing: String?,
  val revision: Int = 0,
  val arrivals: Int = 0
) {
  val isAvailable: Boolean
    get() = missing == null

  /** The state from now on, which says [missing]: this one when nothing changed. */
  fun next(missing: String?): CapabilityState {
    val isChanged = missing != this.missing
    if (!isChanged) {
      return this
    }

    val isArrival = missing == null
    val arrived =
      if (isArrival) {
        1
      } else {
        0
      }
    return CapabilityState(missing, revision + 1, arrivals + arrived)
  }
}

/**
 * Follows one [source]. Whoever hears of a change calls [refresh], from any thread and as often as it likes, and what
 * the source says then is the state.
 */
internal class CapabilityStates(
  private val source: CapabilitySource
) {
  private val newest = MutableStateFlow(CapabilityState(source.whyMissing()))

  /** The state after the last refresh; a collector gets the latest one, so it may skip some it was too slow for. */
  val states: StateFlow<CapabilityState> = newest.asStateFlow()

  /** Refreshes at each change for as long as [parent] lives. */
  fun follow(parent: Disposable) {
    source.listen?.invoke(parent) { refresh() }
    // It may have come or gone between the first look and the listening
    refresh()
  }

  /**
   * Takes over what is true now. Reading and writing are one step under the lock, so of two threads the one that writes
   * last also read last, and a state that is over never replaces a newer one.
   */
  @Synchronized
  fun refresh(): CapabilityState {
    val state = newest.value.next(source.whyMissing())
    newest.value = state
    return state
  }

  /**
   * Fails naming the capability when the project does not have it now. The failure counts as a state that was, so what
   * was answered without the capability is known to be out of date however soon the project gets it.
   */
  fun require() {
    refresh().missing?.let { throw CapabilityUnavailableException(source.capability, it) }
  }

  /**
   * What [work] returns. It runs at once, and as long as it fails for lack of the capability it runs again when the
   * project has it. Only the waiting is cut off, never the work, and [limit] covers all of it: zero takes what there is
   * now, [Duration.INFINITE] never gives up. After that it fails as the work last did.
   */
  suspend fun <Found> within(
    limit: Duration,
    work: suspend () -> Found
  ): Found {
    val deadline = TimeSource.Monotonic.markNow() + limit
    while (true) {
      val before = refresh()
      val outcome = runCatching { work() }
      val isLacking = outcome.exceptionOrNull()?.let(::lackIn)?.capability == source.capability
      val isBack = isLacking && comesWithin(-deadline.elapsedNow(), before)
      if (!isBack) {
        // Any other end of the work too: what it found, another failure, its cancellation
        return outcome.getOrThrow()
      }
    }
  }

  /**
   * Whether the project gets it before [limit] ends, after work that started at [before] had none. At once no for one
   * that never changes, and for one that was there all along: that work would only fail again. It refreshes first, as
   * the caller may be ahead of the event that says it is gone. A cancelled wait leaves nothing behind.
   */
  private suspend fun comesWithin(
    limit: Duration,
    before: CapabilityState
  ): Boolean {
    val now = refresh()
    val canWait = source.listen != null && limit.isPositive()
    return when {
      !canWait -> false
      now.isAvailable -> now != before
      else -> withTimeoutOrNull(limit) { states.first { it.isAvailable } } != null
    }
  }
}
