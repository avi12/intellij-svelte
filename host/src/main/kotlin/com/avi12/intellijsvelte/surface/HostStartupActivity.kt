package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity

/** Starts the app with the project, for a plugin that has work to do before any of its surfaces is opened. */
open class HostStartupActivity :
  ProjectActivity,
  StartsWithProject,
  HostExtension {
  override suspend fun execute(project: Project) {
    startWith(project)
  }

  override fun startWith(project: Project) {
    project.service<ProjectGateService>().onceAllowedToRun { project.service<HostService>().ensureStarted() }
  }
}

/** The same start for a plugin with a build tool, declared apart so each is added and removed on its own. */
class BuildToolStartupActivity : HostStartupActivity()
