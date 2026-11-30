package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity

/** Starts the app with the project, for a plugin that has work to do before any of its surfaces is opened. */
class HostStartupActivity :
  ProjectActivity,
  StartsWithProject {
  override suspend fun execute(project: Project) {
    startWith(project)
  }

  override fun startWith(project: Project) {
    project.service<HostService>().ensureStarted()
  }
}
