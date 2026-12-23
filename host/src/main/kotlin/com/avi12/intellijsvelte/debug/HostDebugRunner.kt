package com.avi12.intellijsvelte.debug

import com.avi12.intellijsvelte.debug.process.HostDebugProcess
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.run.RunSpecHandle
import com.intellij.execution.configurations.RunProfile
import com.intellij.execution.configurations.RunProfileState
import com.intellij.execution.configurations.RunnerSettings
import com.intellij.execution.executors.DefaultDebugExecutor
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.execution.runners.GenericProgramRunner
import com.intellij.execution.ui.RunContentDescriptor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.xdebugger.XDebugProcess
import com.intellij.xdebugger.XDebugProcessStarter
import com.intellij.xdebugger.XDebugSession
import com.intellij.xdebugger.XDebuggerManager

private const val RUNNER_ID_PROPERTY = "debugRunnerId"
private const val FALLBACK_RUNNER_ID = "intellij-svelte.debugRunner"

/** The Debug button of the plugin's run configurations whose type says how it is debugged. */
class HostDebugRunner :
  GenericProgramRunner<RunnerSettings>(),
  HostExtension {
  override fun getRunnerId(): String = HostSettings.valueOf(RUNNER_ID_PROPERTY) ?: FALLBACK_RUNNER_ID

  override fun canRun(
    executorId: String,
    profile: RunProfile
  ): Boolean {
    val isDebugging = executorId == DefaultDebugExecutor.EXECUTOR_ID
    val isOtherRun = !isDebugging || profile !is HostRunConfiguration
    if (isOtherRun) {
      return false
    }
    return RunSpecHandle(profile.type).spec.debugFilePatterns.isNotEmpty()
  }

  override fun doExecute(
    state: RunProfileState,
    environment: ExecutionEnvironment
  ): RunContentDescriptor? {
    FileDocumentManager.getInstance().saveAllDocuments()
    val configuration = environment.runProfile as HostRunConfiguration
    val starter =
      object : XDebugProcessStarter() {
        override fun start(session: XDebugSession): XDebugProcess = HostDebugProcess(session, configuration)
      }
    return XDebuggerManager
      .getInstance(environment.project)
      .newSessionBuilder(starter)
      .environment(environment)
      .startSession()
      .runContentDescriptor
  }
}
