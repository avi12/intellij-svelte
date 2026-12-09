package com.avi12.intellijsvelte.debug.process

import com.avi12.intellijsvelte.debug.model.OutputCategory
import com.intellij.execution.process.ProcessHandler
import com.intellij.execution.process.ProcessOutputTypes
import java.io.OutputStream

/** The program being debugged, as the console and the stop button see it: the app is the one that holds it. */
internal class DebugProcessHandler(
  private val requestStop: () -> Unit
) : ProcessHandler() {
  fun print(
    text: String,
    category: OutputCategory
  ) {
    val outputType =
      when (category) {
        OutputCategory.STDOUT -> ProcessOutputTypes.STDOUT
        OutputCategory.STDERR -> ProcessOutputTypes.STDERR
        OutputCategory.CONSOLE -> ProcessOutputTypes.SYSTEM
      }
    notifyTextAvailable(text, outputType)
  }

  fun finish(exitCode: Int) {
    val isRunning = !isProcessTerminated
    if (isRunning) {
      notifyProcessTerminated(exitCode)
    }
  }

  override fun destroyProcessImpl() {
    requestStop()
    finish(0)
  }

  override fun detachProcessImpl() {
    requestStop()
    notifyProcessDetached()
  }

  override fun detachIsDefault(): Boolean = false

  override fun getProcessInput(): OutputStream? = null
}
