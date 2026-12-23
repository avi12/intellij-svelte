package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity

/** Starts drawing the app's pictures when the project opens; the app itself starts with the first file a provider covers. */
class InlayStartupActivity :
  ProjectActivity,
  HostExtension {
  override suspend fun execute(project: Project) {
    project.service<InlayController>().start()
  }
}
