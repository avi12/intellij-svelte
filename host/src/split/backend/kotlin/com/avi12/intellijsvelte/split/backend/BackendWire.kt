package com.avi12.intellijsvelte.split.backend

import com.avi12.intellijsvelte.split.PLUGIN_ID
import com.avi12.intellijsvelte.split.shared.WireApi
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.extensions.ExtensionPointName
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.platform.rpc.backend.RemoteApiProvider
import fleet.rpc.remoteApiDescriptor
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.receiveAsFlow
import java.util.function.BiFunction
import java.util.function.Consumer

/** The host's end, a class of the plugin's main module that these cannot see. */
private val SERVERS =
  ExtensionPointName<BiFunction<Project, Consumer<String>, Consumer<String>>>("$PLUGIN_ID.splitServer")

/** What takes the lines of one project's connected frontend. */
@Service(Service.Level.PROJECT)
internal class BackendConnection {
  @Volatile
  var toApp: Consumer<String>? = null
}

private fun projectNamed(name: String): Project? = ProjectManager.getInstance().openProjects.find { it.name == name }

internal class BackendWireApi : WireApi {
  override suspend fun lines(projectName: String): Flow<String> {
    val project = checkNotNull(projectNamed(projectName)) { "No project named $projectName is open on the host" }
    val forFrontend = Channel<String>(Channel.UNLIMITED)
    val server = SERVERS.extensionList.first()
    project.service<BackendConnection>().toApp = server.apply(project, Consumer { forFrontend.trySend(it) })
    return forFrontend.receiveAsFlow()
  }

  override suspend fun send(
    projectName: String,
    line: String
  ) {
    projectNamed(projectName)?.service<BackendConnection>()?.toApp?.accept(line)
  }
}

/** Offers the wire to frontends. */
class WireApiProvider : RemoteApiProvider {
  override fun RemoteApiProvider.Sink.remoteApis() {
    remoteApi(remoteApiDescriptor<WireApi>()) { BackendWireApi() }
  }
}

/** Registered so the host can tell that this process holds the project. */
class BackendMarker : Runnable {
  override fun run() = Unit
}
