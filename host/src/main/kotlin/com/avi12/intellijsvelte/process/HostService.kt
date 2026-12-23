package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.dev.errors.IdeErrorWatch
import com.avi12.intellijsvelte.dev.exchange.DevConsole
import com.avi12.intellijsvelte.dev.exchange.DevProblemSource
import com.avi12.intellijsvelte.dev.exchange.DevProblems
import com.avi12.intellijsvelte.ide.ConcurrentCalls
import com.avi12.intellijsvelte.ide.HandlerState
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.ide.appearance.EnvironmentReporter
import com.avi12.intellijsvelte.ide.appearance.ThemeWatcher
import com.avi12.intellijsvelte.ide.appearance.refreshPreviewsForTheme
import com.avi12.intellijsvelte.ide.appearance.themePayload
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.split.SplitRelay
import com.avi12.intellijsvelte.split.SplitRouting
import com.avi12.intellijsvelte.split.SplitSide
import com.avi12.intellijsvelte.split.connectToBackend
import com.avi12.intellijsvelte.split.splitSide
import com.avi12.intellijsvelte.surface.SurfaceRegistry
import com.avi12.intellijsvelte.ui.UiHost
import com.avi12.intellijsvelte.web.runtime.RuntimeEnvironment
import com.avi12.intellijsvelte.wire.LineTransport
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.Messenger
import com.avi12.intellijsvelte.wire.RequestHandler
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.function.Consumer
import kotlin.time.Duration.Companion.seconds

/** How long an app has to get through to a host that was swapped in before it is started again: starting takes a few. */
private val REVIVAL_GRACE = 10.seconds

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

  private val editWait = EditWait(log = { log.info(it) }, onEdited = { startAgain() })

  /** The id of an ended process whose UI is still on show, for the next one to take over. */
  @Volatile
  private var shownBy: Long? = null

  /** In remote development, which side of a split plugin this is. */
  private val side = splitSide()
  internal val relay = SplitRelay(isBackend = side == SplitSide.BACKEND)

  /** Takes the lines for the app: its process, or on a frontend the backend that runs it. */
  @Volatile
  private var toApp: Consumer<String>? = null

  internal val surfaces = SurfaceRegistry(::send)
  internal val ui = UiHost(project, surfaces, ::send, log::warn)
  private val calls = ConcurrentCalls(coroutineScope)
  private val handlerState = HandlerState()
  private val presence = AppPresence(project)
  private val events =
    object : AppEvents {
      override fun greeted() = this@HostService.greeted()

      override fun failed(
        reason: String,
        source: DevProblemSource
      ) = fail(reason, source = source)

      override fun restarted() =
        onUiThread(project) {
          ui.reset()
          surfaces.recover()
        }

      override fun leaves() = dispose()
    }
  internal val messenger =
    Messenger(
      { toApp?.accept(it) },
      makeHandlers(),
      log::warn,
      SplitRouting.firstId(side)
    )

  private val environment = EnvironmentReporter(::send, this)

  init {
    project.service<SessionResources>().onEnd(calls::cancelRunning)
    DevReloadWatcher.startIfAutoReloading(this, pluginPath())
    IdeErrorWatch.startIfDevelopmentRun(this)
    ThemeWatcher(this) {
      send(MessageType.THEME_CHANGED, themePayload())
      environment.report()
      refreshPreviewsForTheme()
    }
  }

  internal fun send(
    type: String,
    data: JsonValue
  ) {
    messenger.send(type, data)
  }

  /** The handlers of the app's requests, over what [handlerState] keeps: they can be made again at any time. */
  private fun makeHandlers(): RequestHandler {
    val ide = IdeContext(project, ::send, coroutineScope, this, handlerState)
    return RequestRouter(HostRoutes(ide, ui, calls, events).table())
  }

  /**
   * A development run swapped code in, on the UI thread. The app's requests go to the new code's handlers from here on.
   * An app that is lost to this host all the same is started again after a moment, in which `dev` may bring it back.
   */
  internal fun codeSwapped() {
    messenger.handleWith(makeHandlers())
    coroutineScope.launch {
      delay(REVIVAL_GRACE)
      onUiThread(project) {
        if (presence.isLost(surfaces.isFailing)) {
          restartApp()
        }
      }
    }
  }

  /** Ends the app's process and starts another over nothing of what it drew, which this host may not have. */
  private fun restartApp() {
    // One that ended on its own waits for an edit ([editWait]), which is what it failed over
    val lost = process?.takeIf { it.isAlive } ?: return
    log.info("The app did not get through to the code that was swapped in: it starts again")
    process = null
    lost.onExit {
      project.service<SessionResources>().end()
      shownBy = null
      startAgain(isAfresh = true)
    }
    lost.stop()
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

  private fun start() {
    val isFrontend = side == SplitSide.FRONTEND
    if (isFrontend) {
      toApp = connectToBackend(project, messenger::receive)
      // The app already greeted the backend: this wire is open as it connects
      greeted()
      return
    }
    // The default project runs the app only for the New Project wizard, so the app skips what runs on a project
    val isWizardRun = project.isDefault
    val kept = shownBy?.let { mapOf(NodeProcess.UI_KEPT_ENVIRONMENT to it.toString()) }.orEmpty()
    val environment =
      mapOf(NodeProcess.WIZARD_ENVIRONMENT to isWizardRun.toString()) +
        RuntimeEnvironment.variables(coroutineScope) + kept
    presence.starting()
    val started =
      NodeProcess.start(pluginPath(), environment) {
        log.info("[app] $it")
        DevConsole.say(it)
      }
    process = started
    started.onExit { exitCode ->
      // A stop comes with the service's disposal, which takes what the app made along; the service is gone by now. An
      // app that was given up for another has said all there was to say
      val isEndedByItself = !isStopping.get() && process === started
      if (isEndedByItself) {
        // A development run starts another at the next edit, and what is on show stays for it to take over
        val reviver = NodeProcess.reviver(pluginPath())
        val isAppReturning = reviver != null
        project.service<SessionResources>().end(isAppReturning)
        val reason = "The app's Node process ended with exit code $exitCode.\n\n${started.stderr.text()}"
        fail(reason, isKeepingContent = isAppReturning)
        if (isAppReturning) {
          shownBy = started.id
          editWait.begin(reviver)
        }
      }
    }
    val wire =
      LineTransport(started.input, started.output) {
        val isForScreen = relay.fromApp(it)
        if (!isForScreen) {
          messenger.receive(it)
        }
      }
    transport = wire
    toApp = Consumer(wire::send)
    wire.start()
    if (isStopping.get()) {
      dispose()
    }
  }

  /** Starts the next app, which takes over what is on show unless it starts [isAfresh]. */
  private fun startAgain(isAfresh: Boolean = false) {
    transport?.close()
    // What the lines of the app before, read after its end, still started
    calls.cancelRunning()
    messenger.close()
    relay.appStopped()
    onUiThread(project) {
      if (isAfresh) {
        ui.reset()
        surfaces.recover()
      } else {
        surfaces.reannounce()
      }
      isStarted.set(false)
      ensureStarted()
    }
  }

  /** The service goes, or the app said it leaves for good. */
  override fun dispose() {
    isStopping.set(true)
    presence.ended()
    editWait.end()
    transport?.close()
    process?.stop()
  }

  private fun fail(
    reason: String,
    isKeepingContent: Boolean = false,
    source: DevProblemSource = DevProblemSource.APP
  ) {
    log.warn(reason)
    presence.failed(reason)
    DevProblems.raise(source, reason)
    onUiThread(project) { surfaces.fail(reason, isKeepingContent) }
  }

  private fun greeted() {
    presence.greeted()
    DevProblems.recover()
    onUiThread(project) { surfaces.healed() }
    // An edited app that started again may answer differently: what shows its answers asks anew
    val isStartedAgain = runs.incrementAndGet() > 1
    if (isStartedAgain) {
      project.service<ProviderChanges>().changed()
    }
    // A backend has no screen to describe: its frontend does that
    val isBackend = side == SplitSide.BACKEND
    if (isBackend) {
      messenger.open {}
      toApp?.let(relay::appStarted)
      return
    }
    messenger.open {
      send(MessageType.THEME_CHANGED, themePayload())
      environment.report(isForced = true)
    }
  }
}
