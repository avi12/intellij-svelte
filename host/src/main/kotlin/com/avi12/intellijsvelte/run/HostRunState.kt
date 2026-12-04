package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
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
internal class HostRunState(
  environment: ExecutionEnvironment,
  private val configuration: HostRunConfiguration
) : CommandLineState(environment) {
  override fun startProcess(): ProcessHandler {
    val project = environment.project
    // Taken now, on the thread the IDE runs the configuration on, not when the answer comes
    val data =
      jsonObject(
        Field.TYPE to configuration.type.toJson(),
        Field.OPTIONS to JsonReader(configuration.storedOptions).readDocument(),
        Field.PROJECT_PATH to project.basePath.toJson()
      )
    val handler =
      DeferredProcessHandler {
        askRunQuestion(project, MessageType.RUN_COMMAND, data)
          .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
          .thenApplyAsync(
            { KillableColoredProcessHandler(commandLineOf(RunCommand.from(it), project.basePath)) },
            AppExecutorUtil.getAppExecutorService()
          )
      }
    ProcessTerminatedListener.attach(handler)
    return handler
  }
}
