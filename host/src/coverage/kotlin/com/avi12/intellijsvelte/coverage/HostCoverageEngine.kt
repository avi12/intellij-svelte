package com.avi12.intellijsvelte.coverage

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.avi12.intellijsvelte.run.configurationTypeOf
import com.intellij.coverage.BaseCoverageSuite
import com.intellij.coverage.CoverageAnnotator
import com.intellij.coverage.CoverageEngine
import com.intellij.coverage.CoverageFileProvider
import com.intellij.coverage.CoverageRunner
import com.intellij.coverage.CoverageSuite
import com.intellij.coverage.SimpleCoverageAnnotator
import com.intellij.execution.configurations.RunConfigurationBase
import com.intellij.execution.configurations.coverage.CoverageEnabledConfiguration
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/**
 * Feeds the IDE's Coverage tool window, "Run with Coverage" and the editor's coverage gutter from the LCOV report a
 * run type with `coverage` writes. A file's data is found by its path, as the report names it.
 */
class HostCoverageEngine :
  CoverageEngine(),
  HostExtension {
  override fun getPresentableText(): String = "LCOV"

  override fun isApplicableTo(configuration: RunConfigurationBase<*>): Boolean =
    configuration is HostRunConfiguration && configurationTypeOf(configuration.type).spec.isCoverable

  override fun createCoverageEnabledConfiguration(
    configuration: RunConfigurationBase<*>
  ): CoverageEnabledConfiguration = HostCoverageEnabledConfiguration(configuration)

  override fun createCoverageSuite(
    name: String,
    project: Project,
    runner: CoverageRunner,
    fileProvider: CoverageFileProvider,
    timestamp: Long
  ): CoverageSuite = HostCoverageSuite(name, project, runner, fileProvider, timestamp)

  override fun createCoverageSuite(
    name: String,
    project: Project,
    runner: CoverageRunner,
    fileProvider: CoverageFileProvider,
    timestamp: Long,
    config: CoverageEnabledConfiguration
  ): CoverageSuite = HostCoverageSuite(name, project, runner, fileProvider, timestamp)

  override fun createEmptyCoverageSuite(coverageRunner: CoverageRunner): CoverageSuite = HostCoverageSuite()

  override fun getCoverageAnnotator(project: Project): CoverageAnnotator = project.service<HostCoverageAnnotator>()

  override fun getQualifiedNames(sourceFile: PsiFile): Set<String> =
    setOfNotNull(sourceFile.virtualFile?.path?.let(::coverageKeyOf))
}

/** A coverage run of a configuration: the report's path is what the app answers when the run starts. */
internal class HostCoverageEnabledConfiguration(
  configuration: RunConfigurationBase<*>
) : CoverageEnabledConfiguration(configuration, CoverageRunner.getInstance(HostCoverageRunner::class.java))

/** One report, as the Coverage tool window lists it. */
internal class HostCoverageSuite : BaseCoverageSuite {
  constructor() : super()

  constructor(
    name: String,
    project: Project,
    runner: CoverageRunner,
    fileProvider: CoverageFileProvider,
    timestamp: Long
  ) : super(name, project, runner, fileProvider, timestamp)

  override fun getCoverageEngine(): CoverageEngine =
    CoverageEngine.EP_NAME.findExtensionOrFail(HostCoverageEngine::class.java)
}

/** Covered lines and files of the project view, counted from the report's data. */
@Service(Service.Level.PROJECT)
internal class HostCoverageAnnotator(
  project: Project
) : SimpleCoverageAnnotator(project)
