package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Field
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.time.Duration

private const val TOGGLES = 2000
private const val READERS = 4

class CapabilityStatesTest {
  private val capability = FakeCapability()
  private val states = capability.states

  private fun changed(isThere: Boolean): CapabilityState {
    capability.change(isThere)
    return states.states.value
  }

  /** Runs [calls] calls on many threads at once, each of which waits without a limit, and gives what they found. */
  private fun findOnManyThreads(
    calls: Int,
    dispatcher: CoroutineDispatcher = Dispatchers.Default
  ): List<Int> =
    runBlocking(dispatcher) {
      val finding =
        List(calls) { number ->
          val found =
            async {
              states.within(Duration.INFINITE) {
                capability.require()
                number
              }
            }
          found
        }
      finding.awaitAll()
    }

  @Test
  fun `each change counts once, however often it is reported`() {
    assertEquals(CapabilityState(WHY_MISSING, revision = 0), states.states.value)
    assertEquals(CapabilityState(missing = null, revision = 1, arrivals = 1), changed(isThere = true))
    assertEquals(CapabilityState(missing = null, revision = 1, arrivals = 1), states.refresh())
    assertEquals(CapabilityState(WHY_MISSING, revision = 2, arrivals = 1), changed(isThere = false))
  }

  @Test
  fun `work that lacked it counts as a time without it, though it is back before anyone else looked`() {
    val before = changed(isThere = true).arrivals
    capability.changeUnsaid(isThere = false)
    assertThrows(CapabilityUnavailableException::class.java) { states.require() }
    assertEquals(before + 1, changed(isThere = true).arrivals)
  }

  @Test
  fun `what is asked before the event of a change is what is true`() {
    capability.changeUnsaid(isThere = true)
    assertTrue(states.refresh().isAvailable)
  }

  @Test
  fun `the wire carries the name and both, under the names the app reads`() {
    val expected =
      jsonObject(
        Field.CAPABILITY to "index".toJson(),
        Field.IS_AVAILABLE to true.toJson(),
        Field.REVISION to 3.toJson()
      )
    assertEquals(expected, payloadOf(Capability.INDEX, CapabilityState(missing = null, revision = 3)))
  }

  @Test
  fun `threads that refresh during the changes never leave an old state or count backwards`() {
    val start = CountDownLatch(1)
    val isDone = AtomicBoolean()
    val isOrdered = AtomicBoolean(true)
    val readers =
      List(READERS) {
        thread {
          start.await()
          var last = states.states.value.revision
          while (!isDone.get()) {
            val revision = states.refresh().revision
            val isBackwards = revision < last
            if (isBackwards) {
              isOrdered.set(false)
            }
            last = revision
          }
        }
      }
    start.countDown()
    repeat(TOGGLES) { turn -> capability.change(isThere = turn % 2 == 0) }
    // The last change is true, and its event is the last that comes
    capability.change(isThere = true)
    isDone.set(true)
    readers.forEach(Thread::join)
    assertTrue(isOrdered.get())
    assertTrue(states.states.value.isAvailable)
  }

  @Test
  fun `calls on many threads each find it, however often it goes while they run`() {
    val isDone = AtomicBoolean()
    val toggling =
      thread {
        while (!isDone.get()) {
          capability.change(isThere = false)
          capability.change(isThere = true)
        }
      }
    val found = findOnManyThreads(TOGGLES)
    isDone.set(true)
    toggling.join()
    assertEquals(List(TOGGLES) { it }, found)
  }
}
