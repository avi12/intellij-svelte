package com.avi12.intellijsvelte.intentions

import com.avi12.intellijsvelte.concurrency.atOnce
import com.avi12.intellijsvelte.diagnostics.DiagnosticFix
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private const val THREADS = 16
private const val ROUNDS = 200
private const val FILE = "/notes.md"
private val PROJECTS = listOf("web", "api")

class IntentionAnswersTest {
  private val asked = IntentionsQuestion(FILE, version = 1, caret = 4)

  private fun offered(
    question: IntentionsQuestion,
    title: String,
    turn: Long = 1
  ) = OfferedIntentions(question, turn, listOf(DiagnosticFix(title, edits = emptyList())))

  private fun IntentionAnswers.titleAt(question: IntentionsQuestion): String? = of(question)?.fixes?.single()?.title

  @Test
  fun `split editors of one file in two projects each find their own answer`() {
    val answers = PROJECTS.associateWith { IntentionAnswers() }
    atOnce(THREADS) { thread, barrier ->
      val project = PROJECTS[thread % PROJECTS.size]
      val kept = answers.getValue(project)
      repeat(ROUNDS) { round ->
        // The two projects hold the same file with the carets at the same places
        val question = IntentionsQuestion(FILE, version = round.toLong(), caret = thread / PROJECTS.size)
        val title = "$project, thread $thread, round $round"
        kept.keep(offered(question, title, kept.nextTurn()))
        // All have kept theirs before any reads, so one lost to another thread's write shows too
        barrier.await()
        assertEquals(title, kept.titleAt(question))
        barrier.await()
      }
    }
  }

  @Test
  fun `an answer is found for its file, version and caret alone`() {
    val answers = IntentionAnswers()
    answers.keep(offered(asked, "Sort"))
    assertEquals("Sort", answers.titleAt(asked.copy()))
    assertNull(answers.of(asked.copy(version = 2)))
    assertNull(answers.of(asked.copy(caret = 5)))
    assertNull(answers.of(asked.copy(file = "/other.md")))
  }

  @Test
  fun `of two answers to one question the one asked for later stands, whichever arrives first`() {
    val answers = IntentionAnswers()
    val earlier = answers.nextTurn()
    val later = answers.nextTurn()
    answers.keep(offered(asked, "later", later))
    answers.keep(offered(asked, "earlier", earlier))
    assertEquals("later", answers.titleAt(asked))
    answers.keep(offered(asked, "latest", answers.nextTurn()))
    assertEquals("latest", answers.titleAt(asked))
  }

  @Test
  fun `the questions asked longest ago are forgotten`() {
    val answers = IntentionAnswers()
    repeat(IntentionAnswers.REMEMBERED + 1) { answers.keep(offered(asked.copy(caret = it), "at $it")) }
    assertNull(answers.of(asked.copy(caret = 0)))
    assertEquals("at 1", answers.titleAt(asked.copy(caret = 1)))
  }
}
