package com.avi12.intellijsvelte.coverage

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.run.HostRunState
import com.avi12.intellijsvelte.run.askRunQuestion
import com.avi12.intellijsvelte.run.configurationTypeOf
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.coverage.CoverageDataManager
import com.intellij.coverage.CoverageEngine
import com.intellij.coverage.CoverageExecutor
import com.intellij.coverage.CoverageLoadErrorReporter
import com.intellij.coverage.CoverageLoadingResult
import com.intellij.coverage.CoverageRunner
import com.intellij.coverage.CoverageSuite
import com.intellij.coverage.FailedCoverageLoadingResult
import com.intellij.coverage.SuccessCoverageLoadingResult
import com.intellij.execution.configurations.RunProfile
import com.intellij.execution.configurations.RunProfileState
import com.intellij.execution.configurations.RunnerSettings
import com.intellij.execution.process.ProcessEvent
import com.intellij.execution.process.ProcessListener
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.execution.runners.GenericProgramRunner
import com.intellij.execution.runners.RunContentBuilder
import com.intellij.execution.ui.RunContentDescriptor
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.fileEditor.FileDocumentManager
import java.nio.file.Files
import java.nio.file.Path
import java.util.concurrent.TimeUnit

private const val READ_TIMEOUT_SECONDS = 60L

/** Reads an LCOV report through the app, which parses it as `parseLcov` does for the editor's own coverage. */
class HostCoverageRunner :
  CoverageRunner(),
  HostExtension {
  override fun getPresentableName(): String = "LCOV"

  override fun getId(): String = "intellij-svelte.lcov"

  override fun getDataFileExtension(): String = "info"

  override fun acceptsCoverageEngine(engine: CoverageEngine): Boolean = engine is HostCoverageEngine

  // On a background thread: the platform loads a suite off the UI thread
  override fun loadCoverageData(
    sessionDataFile: Path,
    baseCoverageSuite: CoverageSuite?,
    reporter: CoverageLoadErrorReporter
  ): CoverageLoadingResult {
    val project = baseCoverageSuite?.project ?: return FailedCoverageLoadingResult("the report has no project")
    val request =
      jsonObject(
        Field.PATH to sessionDataFile.toString().toJson(),
        Field.PROJECT_PATH to project.basePath.toJson()
      )
    return runCatching {
      val answer =
        askRunQuestion(project, MessageType.READ_COVERAGE, request)
          .get(READ_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      SuccessCoverageLoadingResult(projectDataOf(CoveredFile.listFrom(answer)))
    }.getOrElse { FailedCoverageLoadingResult(describeFailure(it.cause ?: it)) }
  }
}

/** "Run with Coverage" of a run type with `coverage`: runs it, then shows the report it wrote once it ends. */
class HostCoverageProgramRunner :
  GenericProgramRunner<RunnerSettings>(),
  HostExtension {
  override fun getRunnerId(): String = "intellij-svelte.coverageRunner"

  override fun canRun(
    executorId: String,
    profile: RunProfile
  ): Boolean {
    val configuration = profile as? HostRunConfiguration ?: return false
    val isCoverageRun = executorId == CoverageExecutor.EXECUTOR_ID
    return isCoverageRun && configurationTypeOf(configuration.type).spec.isCoverable
  }

  override fun doExecute(
    state: RunProfileState,
    environment: ExecutionEnvironment
  ): RunContentDescriptor? {
    FileDocumentManager.getInstance().saveAllDocuments()
    val result = state.execute(environment.executor, this) ?: return null
    val runState = state as? HostRunState
    result.processHandler?.addProcessListener(
      object : ProcessListener {
        override fun processTerminated(event: ProcessEvent) {
          runState?.coverageReport?.let { showReport(environment, Path.of(it)) }
        }
      }
    )
    return RunContentBuilder(result, environment).showRunContent(environment.contentToReuse)
  }

  private fun showReport(
    environment: ExecutionEnvironment,
    report: Path
  ) {
    if (!Files.isRegularFile(report)) {
      return
    }
    val project = environment.project
    val open = {
      val manager = CoverageDataManager.getInstance(project)
      val suite = manager.addExternalCoverageSuite(report, CoverageRunner.getInstance(HostCoverageRunner::class.java))
      manager.coverageGathered(suite)
    }
    ApplicationManager.getApplication().invokeLater(open, project.disposed)
  }
}
