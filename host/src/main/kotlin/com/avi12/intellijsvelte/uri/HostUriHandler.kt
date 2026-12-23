package com.avi12.intellijsvelte.uri

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.projects.projectOfCall
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.secrets.hostPluginName
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.application.ApplicationNamesInfo
import com.intellij.openapi.application.JBProtocolCommand
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.future.await

/**
 * The plugin's `jetbrains://<ide>/<plugin id>/...` links: each goes to the app's `run` of the project the user last
 * worked in, as a whole URL. What the app throws is the message the IDE shows; nothing is shown when it succeeds.
 */
class HostUriHandler :
  JBProtocolCommand(hostPluginId),
  HostExtension {
  override suspend fun execute(
    target: String?,
    parameters: Map<String, String>,
    fragment: String?
  ): String? {
    val project = projectOfCall() ?: return "$NO_PROJECT_TEXT: $hostPluginName runs in a project"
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

  private companion object {
    const val NO_PROJECT_TEXT = "Open a project, or click in the one you mean, then open the link again"
  }
}
