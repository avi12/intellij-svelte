package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.wire.Capability
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.supervisorScope
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.TestFactory
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds

private val SHORT = 20.milliseconds
private val LONG = 30.seconds
private const val FOUND = "found"

/** How a call ends: with what it found, naming what the project lacks, or with nobody waiting for it. */
private enum class End { FOUND, LACKING, CANCELLED }

/** One call that takes a capability, and what happens to the capability meanwhile. */
private class Case(
  val end: End,
  /** How often the work runs. */
  val runs: Int,
  val limits: List<Duration> = listOf(LONG, Duration.INFINITE),
  val start: () -> FakeCapability = { FakeCapability() },
  /** What happens while the work runs for the first time, before it asks for the capability. */
  val duringWork: suspend FakeCapability.() -> Unit = {},
  /** What happens once the call waits, or has ended without waiting. */
  val afterwards: suspend FakeCapability.(call: Deferred<String>) -> Unit = {}
)

private val there = { FakeCapability(isThere = true) }

private val CASES =
  mapOf(
    "it is there" to Case(End.FOUND, runs = 1, limits = listOf(Duration.ZERO, LONG), start = there),
    "it is there for good" to Case(End.FOUND, runs = 1, start = { FakeCapability(isThere = true, canChange = false) }),
    "it is absent for good, and no limit is waited out" to
      Case(End.LACKING, runs = 1, start = { FakeCapability(canChange = false) }),
    "it is absent, and only what there is now will do" to
      Case(End.LACKING, runs = 1, limits = listOf(Duration.ZERO)),
    "it comes in time" to Case(End.FOUND, runs = 2, afterwards = { change(isThere = true) }),
    "it comes too late" to
      Case(
        End.LACKING,
        runs = 1,
        limits = listOf(SHORT),
        afterwards = { call ->
          call.join()
          change(isThere = true)
        }
      ),
    "it goes away in the middle of the work, and comes back" to
      Case(
        End.FOUND,
        runs = 2,
        start = there,
        duringWork = { change(isThere = false) },
        afterwards = { change(isThere = true) }
      ),
    "it goes away in the middle of the work, and the event that says so is late" to
      Case(
        End.FOUND,
        runs = 2,
        start = there,
        duringWork = { changeUnsaid(isThere = false) },
        afterwards = { change(isThere = true) }
      ),
    "it goes away, and is back before the work has failed" to
      Case(
        End.FOUND,
        runs = 2,
        start = there,
        duringWork = {
          change(isThere = false)
          runCatching { require() }.onFailure { change(isThere = true) }.getOrThrow()
        }
      ),
    "only the work saw it gone, as no event told of it" to
      Case(
        End.FOUND,
        runs = 2,
        start = there,
        duringWork = {
          changeUnsaid(isThere = false)
          runCatching { require() }.onFailure { changeUnsaid(isThere = true) }.getOrThrow()
        }
      ),
    "the work says it lacks what was there all along, and would only say so again" to
      Case(
        End.LACKING,
        runs = 1,
        start = there,
        duringWork = { throw CapabilityUnavailableException(Capability.INDEX, WHY_MISSING) }
      ),
    "the limit covers the waits, and cuts no work off" to
      Case(
        End.LACKING,
        runs = 1,
        limits = listOf(SHORT),
        duringWork = { delay(SHORT * 2) },
        afterwards = { call ->
          call.join()
          change(isThere = true)
        }
      ),
    "the caller gives up while it waits, and the work never runs again" to
      Case(
        End.CANCELLED,
        runs = 1,
        afterwards = { call ->
          call.cancel(null)
          change(isThere = true)
        }
      ),
    "the caller gives up while the work runs" to
      Case(
        End.CANCELLED,
        runs = 1,
        start = there,
        duringWork = { delay(LONG) },
        afterwards = { call -> call.cancel(null) }
      )
  )

class CapabilityWaitTest {
  private fun endOf(outcome: Result<String>): End =
    when (val failure = outcome.exceptionOrNull()) {
      null -> End.FOUND
      is CancellationException -> End.CANCELLED
      else -> End.LACKING.also { assertEquals(Capability.INDEX, lackIn(failure)?.capability) }
    }

  private fun check(
    case: Case,
    limit: Duration
  ) = runBlocking {
    val capability = case.start()
    var runs = 0
    supervisorScope {
      val call =
        async(start = CoroutineStart.UNDISPATCHED) {
          capability.states.within(limit) {
            runs++
            val isFirst = runs == 1
            if (isFirst) {
              case.duringWork(capability)
            }
            capability.require()
            FOUND
          }
        }
      case.afterwards(capability, call)
      assertEquals(case.end, endOf(runCatching { call.await() }))
    }
    assertEquals(case.runs, runs)
  }

  @TestFactory
  fun `one call that takes a capability`(): List<DynamicTest> =
    CASES.flatMap { (name, case) -> case.limits.map { limit -> dynamicTest("$limit: $name") { check(case, limit) } } }
}
