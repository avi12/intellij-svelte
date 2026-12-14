package com.avi12.intellijsvelte.uri

import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.secrets.hostPluginName
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.application.ApplicationNamesInfo
import com.intellij.openapi.application.JBProtocolCommand
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.wm.IdeFocusManager
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.future.await

/**
 * The plugin's `jetbrains://<ide>/<plugin id>/...` links: each goes to the app's `run` of the project the user last
 * worked in, as a whole URL. What the app throws is the message the IDE shows; nothing is shown when it succeeds.
 */
class HostUriHandler : JBProtocolCommand(hostPluginId) {
  override suspend fun execute(
    target: String?,
    parameters: Map<String, String>,
    fragment: String?
  ): String? {
    val project = activeProject() ?: return "Open a project, then the link again: $hostPluginName runs in a project"
    val link =
      UriLink(ApplicationNamesInfo.getInstance().scriptName, hostPluginId, target, parameters, fragment)
    val failure =
      runCatching { NodeQuery.request(project, MessageType.HANDLE_URI, link.toRequest()).await() }.exceptionOrNull()
        ?: return null
    if (failure is CancellationException) {
      throw failure
    }
    return describeFailure(failure.cause ?: failure)
  }

  private fun activeProject(): Project? =
    IdeFocusManager
      .getGlobalInstance()
      .lastFocusedFrame
      ?.project
      ?.takeUnless { it.isDisposed }
      ?: ProjectManager.getInstance().openProjects.firstOrNull { !it.isDisposed }
}
