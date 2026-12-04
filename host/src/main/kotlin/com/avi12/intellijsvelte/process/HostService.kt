package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.dev.DevConsole
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeQueue
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.ide.appearance.EnvironmentReporter
import com.avi12.intellijsvelte.ide.appearance.ThemeWatcher
import com.avi12.intellijsvelte.ide.appearance.themePayload
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.ProviderChanges
import com.avi12.intellijsvelte.surface.SurfaceRegistry
import com.avi12.intellijsvelte.ui.UiHost
import com.avi12.intellijsvelte.web.runtime.RuntimeEnvironment
import com.avi12.intellijsvelte.wire.LineTransport
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.Messenger
import com.avi12.intellijsvelte.wire.RequestRouter
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/** One project's app: its Node process, the conversation with it, and the components it asked for. */
@Service(Service.Level.PROJECT)
class HostService(
  private val project: Project,
  private val coroutineScope: CoroutineScope
) : Disposable {
  private val log = logger<HostService>()
  private val isStarted = AtomicBoolean()
  private val isStopping = AtomicBoolean()
  private val runs = AtomicInteger()

  @Volatile
  private var process: NodeProcess? = null

  @Volatile
  private var transport: LineTransport? = null

  internal val surfaces = SurfaceRegistry(::send)
  internal val ui = UiHost(surfaces, ::send, log::warn)
  private val ideQueue = IdeQueue(coroutineScope)
  private val routes =
    HostRoutes(
      ide = IdeContext(project, ::send, coroutineScope, this),
      ui = ui,
      ideQueue = ideQueue,
      onGreeted = ::greeted,
      onFailure = ::fail,
      onShutdown = ::stop
    )
  internal val messenger = Messenger({ transport?.send(it) }, RequestRouter(routes.table()), log::warn)

  private val environment = EnvironmentReporter(::send, this)

  init {
    DevReloadWatcher.startIfAutoReloading(this, pluginPath())
    ThemeWatcher(this) {
      send(MessageType.THEME_CHANGED, themePayload())
      environment.report()
    }
  }

  internal fun send(
    type: String,
    data: JsonValue
  ) {
    messenger.send(type, data)
  }

  /** Counts the runs of the app: a development run starts again after an edit, and what an earlier run answered is stale. */
  internal val generation: Int
    get() = runs.get()

  /** Starts the app unless it was started before; safe to call from any thread, any number of times. */
  internal fun ensureStarted(dispatcher: CoroutineDispatcher = Dispatchers.IO) {
    if (isStarted.compareAndSet(false, true)) {
      coroutineScope.launch(dispatcher) { runCatching { start() }.onFailure { fail(describeFailure(it)) } }
    }
  }

  override fun dispose() = stop()

  private fun start() {
    // The default project runs the app only for the New Project wizard, so the app skips what runs on a project
    val isWizardRun = project.isDefault
    val environment =
      mapOf(NodeProcess.WIZARD_ENVIRONMENT to isWizardRun.toString()) + RuntimeEnvironment.variables(coroutineScope)
    val started =
      NodeProcess.start(pluginPath(), environment) {
        log.info("[app] $it")
        DevConsole.say(it)
      }
    process = started
    started.onExit { exitCode ->
      // A stop comes with the service's disposal, which takes what the app made along; the service is gone by now
      if (!isStopping.get()) {
        project.service<SessionResources>().end()
        fail("The app's Node process ended with exit code $exitCode.\n\n${started.stderr.text()}")
      }
    }
    transport = LineTransport(started.input, started.output, messenger::receive).also { it.start() }
    if (isStopping.get()) {
      stop()
    }
  }

  private fun stop() {
    isStopping.set(true)
    transport?.close()
    process?.stop()
  }

  private fun fail(reason: String) {
    log.warn(reason)
    onUiThread(project) { surfaces.fail(reason) }
  }

  private fun greeted() {
    // An edited app that started again may answer differently: what shows its answers asks anew
    val isStartedAgain = runs.incrementAndGet() > 1
    if (isStartedAgain) {
      project.service<ProviderChanges>().changed()
    }
    messenger.open {
      send(MessageType.THEME_CHANGED, themePayload())
      environment.report(isForced = true)
    }
  }
}
