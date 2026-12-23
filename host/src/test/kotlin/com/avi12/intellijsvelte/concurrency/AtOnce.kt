package com.avi12.intellijsvelte.concurrency

import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CyclicBarrier
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

private const val LIMIT_SECONDS = 30L

/**
 * Runs [work] on [threads] threads that start together, each with its number and a barrier that opens once all of them
 * wait at it, which is how a test has every thread write before any reads. The first failure of a thread ends them all
 * and is thrown here.
 */
internal fun atOnce(
  threads: Int,
  work: (thread: Int, barrier: CyclicBarrier) -> Unit
) {
  val barrier = CyclicBarrier(threads)
  val failures = ConcurrentLinkedQueue<Throwable>()
  val pool = Executors.newFixedThreadPool(threads)
  repeat(threads) { thread ->
    pool.execute {
      runCatching {
        barrier.await()
        work(thread, barrier)
      }.onFailure { failure ->
        failures += failure
        pool.shutdownNow()
      }
    }
  }
  pool.shutdown()
  val isOver = pool.awaitTermination(LIMIT_SECONDS, TimeUnit.SECONDS)
  failures.firstOrNull()?.let { throw it }
  check(isOver) { "The threads did not end within $LIMIT_SECONDS seconds" }
}
