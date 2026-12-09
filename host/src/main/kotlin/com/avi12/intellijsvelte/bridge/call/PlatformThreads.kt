package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.ide.interruptibly
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.runReadActionBlocking
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.ThrowableComputable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The platform's threads for a call: the UI thread, a read action and a background thread (a pooled one that the
 * app's cancel interrupts), and one undoable write command, which the platform runs on the UI thread.
 */
internal class PlatformThreads(
  private val project: Project
) : ThreadRunner {
  override suspend fun <Result> run(
    thread: ThreadChoice,
    block: () -> Result
  ): Result =
    when (thread) {
      ThreadChoice.EDT -> {
        withContext(Dispatchers.EDT) { block() }
      }

      ThreadChoice.READ_ACTION -> {
        interruptibly { runReadActionBlocking { block() } }
      }

      ThreadChoice.WRITE_COMMAND -> {
        withContext(Dispatchers.EDT) { writeCommand(block) }
      }

      ThreadChoice.BACKGROUND -> {
        interruptibly { block() }
      }
    }

  /** Runs on the current thread, which must be able to give [thread]: see [NestedThread]. */
  fun <Result> here(
    thread: ThreadChoice,
    block: () -> Result
  ): Result =
    when (thread) {
      ThreadChoice.WRITE_COMMAND -> writeCommand(block)
      else -> runReadActionBlocking { block() }
    }

  private fun <Result> writeCommand(block: () -> Result): Result =
    WriteCommandAction
      .writeCommandAction(
        project
      ).withName(COMMAND_NAME)
      .compute(
        ThrowableComputable<Result, RuntimeException> {
          block()
        }
      )

  private companion object {
    const val COMMAND_NAME = "Plugin action"
  }
}
