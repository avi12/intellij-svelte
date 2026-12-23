package com.avi12.intellijsvelte.gutter.text

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity

/**
 * Starts drawing the app's gutter text columns when the project opens, or at once when a development run adds the
 * first gutter text provider.
 */
class GutterTextStartupActivity :
  ProjectActivity,
  StartsWithProject,
  HostExtension {
  override suspend fun execute(project: Project) {
    startWith(project)
  }

  override fun startWith(project: Project) {
    project.service<GutterTextController>().start()
  }
}
