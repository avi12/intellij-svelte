package com.avi12.intellijsvelte.indexes.presence

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

private const val TOGGLES = 2000
private const val READERS = 4

class IndexStatesTest {
  private val isIndexed = AtomicBoolean()
  private val index = IndexStates(isIndexed::get)

  private fun change(hasIndex: Boolean): IndexState {
    isIndexed.set(hasIndex)
    return index.refresh()
  }

  @Test
  fun `each change counts once, however often it is reported`() {
    assertEquals(IndexState(hasIndex = false, revision = 0), index.states.value)
    assertEquals(IndexState(hasIndex = true, revision = 1), change(hasIndex = true))
    assertEquals(IndexState(hasIndex = true, revision = 1), index.refresh())
    assertEquals(IndexState(hasIndex = false, revision = 2), change(hasIndex = false))
  }

  @Test
  fun `the wire carries both, under the names the app reads`() {
    val expected = jsonObject(Field.HAS_INDEX to true.toJson(), Field.REVISION to 3.toJson())
    assertEquals(expected, IndexState(hasIndex = true, revision = 3).toJson())
  }

  @Test
  fun `a wait ends with the index`() =
    runBlocking {
      val waiting = async(start = CoroutineStart.UNDISPATCHED) { index.awaitIndex() }
      assertFalse(waiting.isCompleted)
      change(hasIndex = true)
      waiting.await()
    }

  @Test
  fun `a wait that starts before the event of a change goes by what is true`() =
    runBlocking {
      change(hasIndex = true)
      // The index is gone, and nobody said so yet
      isIndexed.set(false)
      val waiting = async(start = CoroutineStart.UNDISPATCHED) { index.awaitIndex() }
      assertFalse(waiting.isCompleted)
      change(hasIndex = true)
      waiting.await()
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
          var last = index.states.value.revision
          while (!isDone.get()) {
            val revision = index.refresh().revision
            val isBackwards = revision < last
            if (isBackwards) {
              isOrdered.set(false)
            }
            last = revision
          }
        }
      }
    start.countDown()
    repeat(TOGGLES) { turn -> change(hasIndex = turn % 2 == 0) }
    // The last change is true, and its event is the last that comes
    change(hasIndex = true)
    isDone.set(true)
    readers.forEach(Thread::join)
    assertTrue(isOrdered.get())
    assertTrue(index.states.value.hasIndex)
  }
}
