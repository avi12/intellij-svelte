package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.run.tests.OutputPipe
import com.avi12.intellijsvelte.run.tests.testFileOf
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

class OutputPipeTest {
  private val asked = mutableListOf<Pair<String, Boolean>>()
  private val answers = mutableListOf<CompletableFuture<String>>()
  private val shown = mutableListOf<String>()
  private val pipe =
    OutputPipe({ text, isDone ->
      asked.add(text to isDone)
      CompletableFuture<String>().also(answers::add)
    }, shown::add)

  @Test
  fun `asks one question at a time and batches what waits`() {
    pipe.add("a")
    pipe.add("b")
    pipe.add("c")
    assertEquals(listOf("a" to false), asked)
    answers[0].complete("A")
    assertEquals(listOf("a" to false, "bc" to false), asked)
    val finished = pipe.finish()
    answers[1].complete("BC")
    answers[2].complete("end")
    finished.join()
    assertEquals("" to true, asked.last())
    assertEquals(listOf("A", "BC", "end"), shown)
  }

  @Test
  fun `shows the output as it is when it cannot be translated`() {
    pipe.add("raw")
    answers[0].completeExceptionally(IllegalStateException())
    assertEquals(listOf("raw"), shown)
  }

  @Test
  fun `reads the file of a test's address`() {
    assertEquals("C:/p/a.test.js", testFileOf("C:/p/a.test.js::math::adds"))
  }
}
