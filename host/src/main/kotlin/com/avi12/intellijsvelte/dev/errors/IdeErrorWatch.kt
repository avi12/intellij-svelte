package com.avi12.intellijsvelte.dev.errors

import com.avi12.intellijsvelte.dev.exchange.DevConsole
import com.avi12.intellijsvelte.dev.exchange.DevProblemSource
import com.avi12.intellijsvelte.dev.exchange.DevProblems
import com.avi12.intellijsvelte.dev.isDevelopmentRun
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import java.util.logging.Handler
import java.util.logging.Level
import java.util.logging.LogManager
import java.util.logging.LogRecord

/**
 * In a development run, every error the IDE logs (`Logger.error`, which is also what its error balloon and an
 * exception of the EDT or a pooled thread become) that involves this plugin goes to the problem feed with a hint, so a
 * coding agent reads it instead of Avi reading a balloon. It listens on the root `java.util.logging` logger the
 * platform's own logger writes to: public API, no internal one.
 */
internal object IdeErrorWatch {
  private val filter = IdeErrorFilter()

  private val handler = ErrorHandler()
  private var users = 0

  /** One handler serves every project: it comes with the first parent and goes with the last. */
  fun startIfDevelopmentRun(parent: Disposable) {
    if (!isDevelopmentRun) {
      return
    }
    val root = LogManager.getLogManager().getLogger("")
    synchronized(this) {
      val isFirst = users++ == 0
      if (isFirst) {
        root.addHandler(handler)
      }
    }
    Disposer.register(parent) {
      synchronized(this) {
        val isLast = --users == 0
        if (isLast) {
          root.removeHandler(handler)
        }
      }
    }
  }

  private class ErrorHandler : Handler() {
    // A report that itself logs an error must not report that one again
    private val isReporting = ThreadLocal.withInitial { false }

    override fun publish(record: LogRecord) {
      val isError = record.level.intValue() >= Level.SEVERE.intValue()
      val isBusy = isReporting.get()
      val isSkipped = !isError || isBusy
      if (isSkipped) {
        return
      }
      isReporting.set(true)
      try {
        report(errorOf(record))
      } finally {
        isReporting.set(false)
      }
    }

    override fun flush() = Unit

    override fun close() = Unit
  }

  private fun report(error: IdeError) {
    if (!filter.accepts(error, System.currentTimeMillis())) {
      return
    }
    val title = titleOf(error)
    DevProblems.raise(DevProblemSource.IDE_ERROR, detailOf(error), title)
    DevConsole.say("$title: ${error.message.lineSequence().firstOrNull().orEmpty()}")
  }

  private fun errorOf(record: LogRecord): IdeError {
    val chain = generateSequence(record.thrown) { it.cause }.take(CAUSE_DEPTH).toList()
    val stack = chain.flatMap { it.stackTrace.asList() }
    val frames =
      stack.map { IdeError.Frame(it.className, it.methodName, it.fileName, it.lineNumber) }
    return IdeError(
      loggerName = record.loggerName.orEmpty(),
      message = record.thrown?.message ?: record.message.orEmpty(),
      throwableClass = record.thrown?.javaClass?.name,
      frames = frames
    )
  }

  private const val CAUSE_DEPTH = 5
}
