package com.avi12.intellijsvelte.intentions

import com.avi12.intellijsvelte.diagnostics.DiagnosticFix
import com.avi12.intellijsvelte.language.ThreadAnswers
import com.intellij.openapi.components.Service
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

/** What the app is asked for intentions about: a file, one version of its text, and where the caret is in it. */
internal data class IntentionsQuestion(
  val file: Any,
  val version: Long,
  val caret: Int
)

/**
 * What the app offered for one [question]: the first intention and the ones under it, none when it had nothing.
 * [turn] is the question's place in the order the project's questions were asked in.
 */
internal class OfferedIntentions(
  val question: IntentionsQuestion,
  val turn: Long,
  val fixes: List<DiagnosticFix>
)

/**
 * What one project's app offered lately, by question. An answer is found only for the exact text and caret it was
 * given for, so neither another editor nor an older version of the document can be handed it. Any thread: the answers
 * are one immutable list, replaced whole.
 */
@Service(Service.Level.PROJECT)
internal class IntentionAnswers {
  private val turns = AtomicLong()
  private val latest = AtomicReference(emptyList<OfferedIntentions>())

  /** The place of a question that is about to be asked. */
  fun nextTurn(): Long = turns.incrementAndGet()

  /** Keeps an answer, unless the same question was asked again since and that later answer is already here. */
  fun keep(answer: OfferedIntentions) {
    latest.updateAndGet { kept -> kept.including(answer) }
  }

  fun of(question: IntentionsQuestion): OfferedIntentions? = latest.get().firstOrNull { it.question == question }

  private fun List<OfferedIntentions>.including(answer: OfferedIntentions): List<OfferedIntentions> {
    val isOutrun = any { it.question == answer.question && it.turn > answer.turn }
    if (isOutrun) {
      return this
    }
    return (listOf(answer) + filterNot { it.question == answer.question }).take(REMEMBERED)
  }

  companion object {
    /** How many questions keep their answer: more than the editors on screen, each of which asks about its caret. */
    const val REMEMBERED = 32
  }
}

/** What the thread that asks for the menu was offered last, for the questions that name no project or editor. */
@Service(Service.Level.APP)
internal class IntentionsOfThread {
  val offered = ThreadAnswers<OfferedIntentions>()
}
