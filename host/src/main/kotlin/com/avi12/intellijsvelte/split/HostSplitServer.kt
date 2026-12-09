package com.avi12.intellijsvelte.split

import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import java.util.function.BiFunction
import java.util.function.Consumer

/** What the backend module calls when a frontend connects to a project. */
class HostSplitServer : BiFunction<Project, Consumer<String>, Consumer<String>> {
  override fun apply(
    project: Project,
    frontend: Consumer<String>
  ): Consumer<String> {
    val host = project.service<HostService>()
    host.ensureStarted()
    return host.relay.connectFrontend(frontend)
  }
}
