package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.concurrency.atOnce
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.projects.projectNamed
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import java.util.concurrent.CancellationException
import java.util.concurrent.CompletableFuture
import java.util.concurrent.atomic.AtomicInteger

private const val THREADS = 16
private const val ROUNDS = 200
private val PROJECTS = listOf("web", "api")

class CachedAnswersTest {
  private val key = AnswerKey("clock", "getText", "")

  private fun answerOf(text: String) = Answer(JsonString(text), HandleTable())

  private fun arrived(text: String) = CompletableFuture.completedFuture(answerOf(text))

  @Test
  fun `two projects asking the same question at once each get their own app's answer`() {
    val caches = PROJECTS.associateWith { CachedAnswers(minIntervalMs = 0L) }
    atOnce(THREADS) { thread, barrier ->
      val project = PROJECTS[thread % PROJECTS.size]
      val cache = caches.getValue(project)
      repeat(ROUNDS) { round ->
        val question = key.copy(arguments = "$round")
        cache.refresh(question) { arrived("$project $round") }
        barrier.await()
        assertEquals(JsonString("$project $round"), cache.get(question)?.json)
        barrier.await()
      }
    }
  }

  @Test
  fun `questions of many threads at once keep their answers apart`() {
    val cache = CachedAnswers(minIntervalMs = 0L)
    atOnce(THREADS) { thread, barrier ->
      val question = key.copy(arguments = "$thread")
      repeat(ROUNDS) { round ->
        cache.refresh(question) { arrived("$thread $round") }
        barrier.await()
        assertEquals(JsonString("$thread $round"), cache.get(question)?.json)
        barrier.await()
      }
    }
  }

  @Test
  fun `a question many threads ask at once goes to the app once`() {
    val now = 0L
    repeat(ROUNDS) { round ->
      val cache = CachedAnswers(clock = { now })
      val asked = AtomicInteger()
      atOnce(THREADS) { _, _ ->
        cache.refresh(key) {
          asked.incrementAndGet()
          arrived("$round")
        }
      }
      assertEquals(1, asked.get())
    }
  }

  @Test
  fun `a question that could not be asked keeps its last answer and is asked again, and a cancellation is passed on`() {
    val cache = CachedAnswers(minIntervalMs = 0L)
    cache.refresh(key) { arrived("12:00") }
    cache.refresh(key) { error("no app") }
    assertEquals(JsonString("12:00"), cache.get(key)?.json)
    assertThrows(CancellationException::class.java) { cache.refresh(key) { throw CancellationException() } }
    cache.refresh(key) { CompletableFuture.failedFuture(IllegalStateException("no answer")) }
    assertEquals(JsonString("12:00"), cache.get(key)?.json)
    cache.refresh(key) { arrived("12:01") }
    assertEquals(JsonString("12:01"), cache.get(key)?.json)
  }

  @Test
  fun `the questions used longest ago are forgotten`() {
    val cache = CachedAnswers(capacity = 2)
    val questions = listOf("a", "b", "c").map { key.copy(arguments = it) }
    questions.forEach { question -> cache.refresh(question) { arrived(question.arguments) } }
    assertNull(cache.get(questions[0]))
    assertEquals(JsonString("b"), cache.get(questions[1])?.json)
    assertEquals(JsonString("c"), cache.get(questions[2])?.json)
  }

  @Test
  fun `the project a call is marked with is no part of the question, though its mark is new each time`() {
    val project = projectNamed("web")
    assertEquals(ArgumentKey.of(listOf("a")), ArgumentKey.of(listOf(OfProject(project), "a")))
    assertEquals(ArgumentKey.of(listOf(OfProject(project), "a")), ArgumentKey.of(listOf(OfProject(project), "a")))
  }
}
