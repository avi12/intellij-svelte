package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.run.tests.OutputPipe
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.execution.process.ProcessEvent
import com.intellij.execution.process.ProcessHandler
import com.intellij.execution.process.ProcessListener
import com.intellij.execution.process.ProcessOutputType
import com.intellij.execution.process.ProcessOutputTypes
import com.intellij.openapi.util.Key
import java.io.OutputStream
import java.util.concurrent.CompletableFuture

private const val FAILED_EXIT_CODE = 1

/**
 * The process of a run before the app has answered: it passes on the output, input, exit and stop of the process
 * [start] makes later, so the IDE never waits for the app on the UI thread. A stop before that starts nothing that
 * stays running.
 */
internal class DeferredProcessHandler(
  private val pipeTo: ((String) -> Unit) -> OutputPipe? = { null },
  private val start: () -> CompletableFuture<out ProcessHandler>
) : ProcessHandler() {
  @Volatile private var delegate: ProcessHandler? = null

  override fun startNotify() {
    super.startNotify()
    start().whenComplete { started, failure ->
      val hasStarted = failure == null
      if (hasStarted) {
        follow(started)
      } else {
        notifyTextAvailable("${describeFailure(failure.cause ?: failure)}\n", ProcessOutputTypes.STDERR)
        notifyProcessTerminated(FAILED_EXIT_CODE)
      }
    }
  }

  override fun destroyProcessImpl() {
    val running = delegate
    val isStarted = running != null
    if (isStarted) {
      running.destroyProcess()
    } else {
      notifyProcessTerminated(FAILED_EXIT_CODE)
    }
  }

  override fun detachProcessImpl() {
    delegate?.detachProcess()
    notifyProcessDetached()
  }

  override fun detachIsDefault(): Boolean = false

  override fun getProcessInput(): OutputStream =
    object : OutputStream() {
      override fun write(byte: Int) {
        delegate?.processInput?.write(byte)
      }

      override fun flush() {
        delegate?.processInput?.flush()
      }
    }

  private fun follow(started: ProcessHandler) {
    val pipe = pipeTo { notifyTextAvailable(it, ProcessOutputTypes.STDOUT) }
    started.addProcessListener(
      object : ProcessListener {
        override fun onTextAvailable(
          event: ProcessEvent,
          outputType: Key<*>
        ) {
          val isPiped = pipe != null && ProcessOutputType.isStdout(outputType)
          if (isPiped) {
            pipe.add(event.text)
          } else {
            notifyTextAvailable(event.text, outputType)
          }
        }

        override fun processTerminated(event: ProcessEvent) {
          val shown = pipe?.finish() ?: return notifyProcessTerminated(event.exitCode)
          shown.whenComplete { _, _ -> notifyProcessTerminated(event.exitCode) }
        }
      }
    )
    delegate = started
    started.startNotify()
    val isStopped = isProcessTerminating || isProcessTerminated
    if (isStopped) {
      started.destroyProcess()
    }
  }
}
