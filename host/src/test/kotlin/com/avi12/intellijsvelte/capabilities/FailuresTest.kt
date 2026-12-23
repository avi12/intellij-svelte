package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Failure
import com.avi12.intellijsvelte.wire.Frame
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.ResponseFrame
import com.intellij.openapi.project.IndexNotReadyException
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.DynamicTest.dynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

private const val NO_TERMINAL = "There is no terminal"
private const val CALL = "call 2 of 3: the index is not ready (calling FileBasedIndex#getAllKeys)"

/**
 * What the platform throws from a read that takes the index; its own factory asks the application, which no test has.
 */
private fun indexNotReady(): Throwable {
  val constructor = IndexNotReadyException::class.java.declaredConstructors.single()
  constructor.isAccessible = true
  return constructor.newInstance(*arrayOfNulls(constructor.parameterCount)) as Throwable
}

/** An exception whose causes lead back to it. */
private fun causedByItself(): Throwable {
  val outer = IllegalStateException("outer")
  outer.initCause(IllegalArgumentException("inner", outer))
  return outer
}

class FailuresTest {
  @TestFactory
  fun `a reply names what was missing, whatever threw it`(): List<DynamicTest> =
    mapOf(
      "the host's own" to
        Pair(CapabilityUnavailableException(Capability.TERMINAL, NO_TERMINAL), Failure(NO_TERMINAL, "terminal")),
      "the host's own, wrapped" to
        Pair(
          IllegalStateException("shim", CapabilityUnavailableException(Capability.TERMINAL, NO_TERMINAL)),
          Failure("shim", "terminal")
        ),
      "the platform's" to Pair(indexNotReady(), Failure(NO_INDEX, "index")),
      "the platform's, wrapped twice, as a bridge call does" to
        Pair(
          IllegalStateException(CALL, RuntimeException(indexNotReady())),
          Failure(CALL, "index")
        ),
      "another failure" to Pair(IllegalStateException("no editor"), Failure("no editor")),
      "a failure without a message" to Pair(NullPointerException(), Failure("NullPointerException")),
      "a failure that causes itself" to Pair(causedByItself(), Failure("outer"))
    ).map { (name, case) -> dynamicTest(name) { assertEquals(case.second, failureOf(case.first)) } }

  @Test
  fun `a request is settled once, and what comes after hears that it was not sent`() {
    val sent = mutableListOf<Frame>()
    val reply = Reply(1) { sent += it }
    assertTrue(reply.settle(Result.success(1.toJson())))
    assertFalse(reply.settle(Result.failure(IllegalStateException("late"))))
    assertEquals(listOf<Frame>(ResponseFrame(1, 1.toJson())), sent)
  }

  @Test
  fun `a failure the app answered with is thrown as the same failure`() {
    for (failure in listOf(Failure("no index", "index"), Failure("boom"))) {
      assertEquals(failure, failureOf(failure.toException()))
    }
  }
}
