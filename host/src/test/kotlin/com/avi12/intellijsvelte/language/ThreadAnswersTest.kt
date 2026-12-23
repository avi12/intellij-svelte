package com.avi12.intellijsvelte.language

import com.avi12.intellijsvelte.concurrency.atOnce
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private const val THREADS = 16
private const val ROUNDS = 200
private val PROJECTS = listOf("web", "api")

class ThreadAnswersTest {
  @Test
  fun `two projects asked at once on many threads never swap answers`() {
    val answers = ThreadAnswers<String>()
    atOnce(THREADS) { thread, barrier ->
      val project = PROJECTS[thread % PROJECTS.size]
      repeat(ROUNDS) { round ->
        val own = "$project, thread $thread, round $round"
        answers.keep(own)
        // All have kept theirs before any reads: one field for all would hand every thread but one a foreign answer
        barrier.await()
        assertEquals(own, answers.get())
        barrier.await()
      }
    }
  }

  @Test
  fun `a thread that kept nothing, or forgot what it kept, has no answer`() {
    val answers = ThreadAnswers<String>()
    answers.keep("web")
    atOnce(THREADS) { _, _ -> assertNull(answers.get()) }
    assertEquals("web", answers.get())
    answers.keep(null)
    assertNull(answers.get())
  }
}
