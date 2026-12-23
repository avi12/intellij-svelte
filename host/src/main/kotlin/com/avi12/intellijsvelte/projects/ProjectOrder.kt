package com.avi12.intellijsvelte.projects

/**
 * The order that answers "which project is this call about?": one the call names, then one that owns what the call is
 * about, then the one the user last worked in, then the only one open. A step that gives nothing usable leaves it to the
 * next, which is asked only then. With several projects open and none of the first three known there is no answer, and
 * none either for something several of them hold while the user works in another: the first of a list is a guess, and
 * the one worked in does not hold it.
 */
internal class ProjectOrder<Candidate : Any>(
  private val isUsable: (Candidate) -> Boolean,
  private val findLastWorkedIn: () -> Candidate?,
  private val findOpen: () -> List<Candidate>
) {
  /**
   * @param named The projects the call names.
   * @param owners For each thing the call is about, every project that holds it.
   */
  fun choose(
    named: Sequence<Candidate>,
    owners: Sequence<List<Candidate>>
  ): Candidate? {
    named.firstOrNull(isUsable)?.let { return it }
    var isAnyShared = false
    for (usable in owners.map { it.filter(isUsable) }.filter { it.isNotEmpty() }) {
      ownerAmong(usable)?.let { return it }
      isAnyShared = true
    }
    if (isAnyShared) {
      return null
    }

    return lastWorkedIn() ?: findOpen().filter(isUsable).singleOrNull()
  }

  // Several open projects can hold one file: the user means the one they work in
  private fun ownerAmong(holders: List<Candidate>): Candidate? =
    holders.singleOrNull() ?: lastWorkedIn()?.takeIf { it in holders }

  private fun lastWorkedIn(): Candidate? = findLastWorkedIn()?.takeIf(isUsable)
}
