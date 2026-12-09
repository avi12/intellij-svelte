package com.avi12.intellijsvelte.split.frontend

import com.avi12.intellijsvelte.split.shared.WireApi
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.platform.rpc.RemoteApiProviderService
import fleet.rpc.remoteApiDescriptor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import java.util.function.BiFunction
import java.util.function.Consumer

@Service(Service.Level.PROJECT)
internal class FrontendConnection(
  private val project: Project,
  private val scope: CoroutineScope
) {
  fun open(onLine: Consumer<String>): Consumer<String> {
    val forApp = Channel<String>(Channel.UNLIMITED)
    scope.launch {
      val api = RemoteApiProviderService.resolve(remoteApiDescriptor<WireApi>())
      // Asked first, which connects: a line sent before would find nobody
      val fromApp = api.lines(project.name)
      launch {
        for (line in forApp) {
          api.send(project.name, line)
        }
      }
      fromApp.collect(onLine::accept)
    }
    return Consumer { forApp.trySend(it) }
  }
}

/** What the host calls on the frontend for its line to the app. */
class FrontendClient : BiFunction<Project, Consumer<String>, Consumer<String>> {
  override fun apply(
    project: Project,
    onLine: Consumer<String>
  ): Consumer<String> = project.service<FrontendConnection>().open(onLine)
}
