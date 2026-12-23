package com.avi12.intellijsvelte.language

import java.util.Collections
import java.util.WeakHashMap

/**
 * The last answer each thread got, for an extension the platform asks in two calls of which only the first says what
 * it is about (an intention's `isAvailable`, then its `getText`). Such an extension is one object for every project, so
 * the answer cannot be a field of it: two projects asked at once would swap theirs. The platform makes both calls on
 * one thread, so the thread is what ties them.
 *
 * Held by a service, not by a `ThreadLocal`, which would keep the plugin's classes on the platform's threads after the
 * plugin is unloaded. A thread that ends takes its answer along. An answer must hold no project, editor or PSI.
 */
internal class ThreadAnswers<Answer : Any> {
  private val answers = Collections.synchronizedMap(WeakHashMap<Thread, Answer>())

  /** Keeps [answer] as this thread's last one; null forgets the one it had. */
  fun keep(answer: Answer?) {
    val thread = Thread.currentThread()
    val hasNone = answer == null
    if (hasNone) {
      answers.remove(thread)
      return
    }
    answers[thread] = answer
  }

  /** What this thread kept last. */
  fun get(): Answer? = answers[Thread.currentThread()]
}
