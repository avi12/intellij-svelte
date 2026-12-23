package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.run.HostRunConfiguration
import com.intellij.execution.Executor
import com.intellij.execution.Location
import com.intellij.execution.PsiLocation
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.execution.testframework.AbstractTestProxy
import com.intellij.execution.testframework.actions.AbstractRerunFailedTestsAction
import com.intellij.execution.testframework.sm.runner.SMTRunnerConsoleProperties
import com.intellij.execution.testframework.sm.runner.SMTestLocator
import com.intellij.execution.ui.ConsoleView
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiManager
import com.intellij.psi.search.GlobalSearchScope

private const val FRAMEWORK_NAME = "intellij-svelte"

/** Opens the file of a test's address, at the line the result named. */
private object HostTestLocator :
  SMTestLocator,
  HostExtension {
  override fun getLocation(
    protocol: String,
    path: String,
    project: Project,
    scope: GlobalSearchScope
  ): List<Location<PsiElement>> = locate(protocol, path, null, project)

  override fun getLocation(
    protocol: String,
    path: String,
    metainfo: String?,
    project: Project,
    scope: GlobalSearchScope
  ): List<Location<PsiElement>> = locate(protocol, path, metainfo?.toIntOrNull(), project)

  private fun locate(
    protocol: String,
    path: String,
    line: Int?,
    project: Project
  ): List<Location<PsiElement>> {
    val isOurs = protocol == TEST_LOCATION_PROTOCOL
    if (!isOurs) {
      return emptyList()
    }
    val file = LocalFileSystem.getInstance().findFileByPath(testFileOf(path)) ?: return emptyList()
    val psiFile = PsiManager.getInstance(project).findFile(file) ?: return emptyList()
    val document = psiFile.viewProvider.document
    val offset =
      line
        ?.takeIf { document != null && it >= 0 && it < document.lineCount }
        ?.let { document?.getLineStartOffset(it) }
    val element = offset?.let { psiFile.findElementAt(it) } ?: psiFile
    return listOf(PsiLocation(project, element))
  }
}

/** The names of a test's suites and its own; the root of the tree is not one of them. */
private fun pathOf(test: AbstractTestProxy): List<String> =
  generateSequence(test) { it.parent }
    .takeWhile { it.parent != null }
    .map { it.name }
    .toList()
    .asReversed()

private class RerunFailedTests(
  console: ConsoleView,
  private val configuration: HostRunConfiguration,
  private val tests: TestSpec
) : AbstractRerunFailedTestsAction(console) {
  override fun getRunProfile(environment: ExecutionEnvironment): MyRunProfile {
    val failed = getFailedTests(environment.project).filter { it.isLeaf }.map(::pathOf)
    return object : MyRunProfile(configuration) {
      override fun getModules(): Array<Module> = Module.EMPTY_ARRAY

      override fun getState(
        executor: Executor,
        environment: ExecutionEnvironment
      ) = HostTestState(environment, configuration, tests, failed)
    }
  }
}

/** How the results tree of a run behaves: ids instead of names, source navigation and rerunning failures. */
internal class HostTestProperties(
  private val hostConfiguration: HostRunConfiguration,
  executor: Executor,
  private val tests: TestSpec
) : SMTRunnerConsoleProperties(hostConfiguration, FRAMEWORK_NAME, executor) {
  init {
    isIdBasedTestTree = true
  }

  override fun getTestLocator(): SMTestLocator = HostTestLocator

  override fun createRerunFailedTestsAction(consoleView: ConsoleView): AbstractRerunFailedTestsAction? {
    if (!tests.canRerunFailed) {
      return null
    }
    val action = RerunFailedTests(consoleView, hostConfiguration, tests)
    action.init(this)
    return action
  }
}
