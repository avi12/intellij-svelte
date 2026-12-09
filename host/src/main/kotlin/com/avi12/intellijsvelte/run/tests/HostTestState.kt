package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.run.HostRunState
import com.avi12.intellijsvelte.run.askRunQuestion
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.TestField
import com.intellij.execution.DefaultExecutionResult
import com.intellij.execution.ExecutionResult
import com.intellij.execution.Executor
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.execution.runners.ProgramRunner
import com.intellij.execution.testframework.sm.SMTestRunnerConnectionUtil
import com.intellij.execution.testframework.sm.runner.ui.SMTRunnerConsoleView
import java.util.UUID
import java.util.concurrent.TimeUnit

private const val TRANSLATE_TIMEOUT_SECONDS = 10L

/** What Run does for a type with `tests`: the same process, with its output shown as a results tree. */
internal class HostTestState(
  environment: ExecutionEnvironment,
  private val configuration: HostRunConfiguration,
  private val tests: TestSpec,
  failed: List<List<String>>? = null
) : HostRunState(environment, configuration, failed) {
  override fun pipeTo(show: (String) -> Unit): OutputPipe? {
    if (!tests.hasReporter) {
      return null
    }
    val project = environment.project
    val run = UUID.randomUUID().toString()
    val about = requestMembers()
    return OutputPipe({ text, isDone ->
      val chunk =
        mapOf(
          TestField.RUN to run.toJson(),
          Field.TEXT to text.toJson(),
          Field.IS_DONE to isDone.toJson()
        )
      val data = JsonObject(about + chunk)
      askRunQuestion(project, MessageType.READ_TEST_OUTPUT, data)
        .orTimeout(TRANSLATE_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .thenApply { it.requireString(TestField.OUTPUT) }
    }, show)
  }

  override fun execute(
    executor: Executor,
    runner: ProgramRunner<*>
  ): ExecutionResult {
    val properties = HostTestProperties(configuration, executor, tests)
    val process = startProcess()
    val console =
      SMTestRunnerConnectionUtil.createAndAttachConsole(properties.testFrameworkName, process, properties)
    val result = DefaultExecutionResult(console, process)
    val rerun = properties.createRerunFailedTestsAction(console)
    val view = console as? SMTRunnerConsoleView
    val canRerun = rerun != null && view != null
    if (canRerun) {
      rerun.setModelProvider { view.resultsViewer }
      result.setRestartActions(rerun)
    }
    return result
  }
}
