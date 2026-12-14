package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.run.tests.OutputPipe
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.TestField
import com.intellij.execution.configurations.CommandLineState
import com.intellij.execution.configurations.GeneralCommandLine
import com.intellij.execution.process.KillableColoredProcessHandler
import com.intellij.execution.process.ProcessHandler
import com.intellij.execution.process.ProcessTerminatedListener
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.SystemInfo
import com.intellij.util.EnvironmentUtil
import com.intellij.util.concurrency.AppExecutorUtil
import java.nio.file.Path
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 30L

// CoverageExecutor.EXECUTOR_ID, which lives in the coverage module a plugin without `coverage` never loads
private const val COVERAGE_EXECUTOR_ID = "Coverage"

/** Asks the app a question about a run configuration, starting the app when it was not; any thread, never waits. */
internal fun askRunQuestion(
  project: Project,
  messageType: String,
  data: JsonValue
): CompletableFuture<JsonValue> {
  val host = project.service<HostService>()
  host.ensureStarted()
  return host.messenger.request(messageType, data)
}

private fun programOf(name: String): String =
  if (SystemInfo.isWindows) {
    windowsProgramOf(name, EnvironmentUtil.getValue("PATH").orEmpty())
  } else {
    name
  }

/** The command line of what the app named; a bare program name is looked up in the PATH, `npm.cmd` included. */
private fun commandLineOf(
  run: RunCommand,
  projectPath: String?
): GeneralCommandLine {
  val program = programOf(run.command)
  val commandLine =
    GeneralCommandLine(program)
      .withParameters(run.args)
      .withEnvironment(run.env)
      .withCharset(Charsets.UTF_8)
  val directory = run.cwd ?: projectPath ?: return commandLine
  return commandLine.withWorkingDirectory(Path.of(directory))
}

/** What Run does: the console shows at once, and the process starts when the app has said what to start. */
internal open class HostRunState(
  environment: ExecutionEnvironment,
  private val configuration: HostRunConfiguration,
  private val failed: List<List<String>>? = null
) : CommandLineState(environment) {
  /** The configuration as a question to the app names it, taken on the thread the IDE runs the configuration on. */
  protected fun requestMembers(): Map<String, JsonValue> =
    mapOf(
      Field.TYPE to configuration.type.toJson(),
      Field.OPTIONS to JsonReader(configuration.storedOptions).readDocument(),
      Field.PROJECT_PATH to environment.project.basePath.toJson()
    )

  /** A run of "Run with Coverage". */
  val isCoverage: Boolean get() = environment.executor.id == COVERAGE_EXECUTOR_ID

  /** The LCOV report the coverage run writes, once the app said what to start; null for any other run. */
  @Volatile
  var coverageReport: String? = null
    private set

  /** What stands between the process's output and the console; nothing for a plain run. */
  protected open fun pipeTo(show: (String) -> Unit): OutputPipe? = null

  override fun startProcess(): ProcessHandler {
    val project = environment.project
    // Taken now, not when the answer comes
    val rerun = failed?.map { path -> JsonArray(path.map { it.toJson() }) }
    val failedMember = rerun?.let { mapOf(TestField.FAILED to JsonArray(it)) }.orEmpty()
    val coverageMember = mapOf(Field.IS_COVERAGE to true.toJson()).takeIf { isCoverage }.orEmpty()
    val data = JsonObject(requestMembers() + failedMember + coverageMember)
    val handler =
      DeferredProcessHandler(::pipeTo) {
        askRunQuestion(project, MessageType.RUN_COMMAND, data)
          .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
          .thenApplyAsync(
            {
              val run = RunCommand.from(it)
              coverageReport = run.coverageReport
              KillableColoredProcessHandler(commandLineOf(run, project.basePath))
            },
            AppExecutorUtil.getAppExecutorService()
          )
      }
    ProcessTerminatedListener.attach(handler)
    return handler
  }
}
