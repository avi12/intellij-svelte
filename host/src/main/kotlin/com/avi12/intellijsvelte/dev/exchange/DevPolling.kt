package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.intellij.openapi.Disposable
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.util.Disposer
import com.intellij.util.concurrency.AppExecutorUtil
import java.util.concurrent.TimeUnit

private val log = logger<Contribution>()

/** Runs [tick] on a pooled thread every [milliseconds] until [parent] is disposed; a failed tick does not stop it. */
internal fun pollEvery(
  parent: Disposable,
  milliseconds: Long,
  tick: () -> Unit
) {
  val task =
    AppExecutorUtil.getAppScheduledExecutorService().scheduleWithFixedDelay(
      { runCatching(tick).onFailure { log.warn("A development run's watch failed once", it) } },
      milliseconds,
      milliseconds,
      TimeUnit.MILLISECONDS
    )
  Disposer.register(parent) { task.cancel(false) }
}
