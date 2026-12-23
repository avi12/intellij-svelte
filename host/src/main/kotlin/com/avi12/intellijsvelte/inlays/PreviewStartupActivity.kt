package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.dev.register.StartsWithProject
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity

/**
 * Starts drawing the app's editor previews when the project opens, or at once when a development run adds the first
 * previews provider; the controller that draws the inlays draws them too.
 */
class PreviewStartupActivity :
  ProjectActivity,
  StartsWithProject,
  HostExtension {
  override suspend fun execute(project: Project) {
    startWith(project)
  }

  override fun startWith(project: Project) {
    project.service<InlayController>().start()
  }
}
