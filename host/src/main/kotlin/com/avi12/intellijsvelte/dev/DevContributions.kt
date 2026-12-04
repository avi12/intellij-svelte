package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.register.ApplyOutcome
import com.avi12.intellijsvelte.dev.register.ContributionRegistry
import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.dev.resources.diskResources
import com.avi12.intellijsvelte.dev.resources.reloadLanguages
import com.avi12.intellijsvelte.dev.resources.reloadSyntaxTrees
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.intellij.ide.plugins.DynamicPluginListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.extensions.ExtensionPointListener
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.job
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption
import kotlin.io.path.readText

/**
 * In a development run, registers the descriptor's contributions the jar leaves out (`src/pipeline/dev-descriptor.ts`)
 * and applies each edit `intellij-svelte dev` hands over through the exchange folder (`src/dev/reload/live-apply.ts`): what
 * changed is disposed and registered again, the settings and icons are read anew, and the answer says what happened.
 */
@Service(Service.Level.APP)
internal class DevContributions(
  private val scope: CoroutineScope
) : Disposable {
  private var registry: ContributionRegistry? = null
  private var atStart: Set<String> = emptySet()
  private var wanted: List<Contribution> = emptyList()

  @Volatile private var handledStamp = 0L

  /**
   * Registers the contributions once per load of the plugin, then runs [then]; both on the UI thread, once no modal
   * dialog is open, since the IDE changes its models only then.
   */
  fun start(then: () -> Unit) {
    ApplicationManager.getApplication().invokeLater({
      val isStarted = registry != null
      if (!isStarted) {
        begin()
      }
      then()
    }, ModalityState.nonModal())
  }

  fun projectOpened(project: Project) {
    ApplicationManager.getApplication().invokeLater({ registry?.projectOpened(project) }, ModalityState.nonModal())
  }

  override fun dispose() = Unit

  private fun begin() {
    val folder = DevResources.folder ?: return
    val plugin = ownDescriptor() ?: return log.warn("The dev opener is not registered, so no contributions apply live")
    val bundled = DevContributions::class.java.getResource("/$CONTRIBUTIONS_FILE")?.readText()
    atStart =
      bundled
        ?.let { readContributions(JsonReader(it).readDocument()) }
        .orEmpty()
        .filter { it.isStatic }
        .map { it.key }
        .toSet()
    registry = ContributionRegistry(plugin, this, scope)
    disposeBeforeUnload(plugin)
    // Before anything registers, so what it reads comes from disk
    diskResources.refresh(folder, openProjects())
    val outcome = applyFrom(folder, emptyList())
    log.info("Registered ${outcome.registered} contributions of the descriptor live")
    outcome.errors.forEach { log.warn("A contribution did not register: $it") }
    val exchange = DevProperties.valueOf(EXCHANGE_PROPERTY)?.let { Path.of(it) } ?: return
    pollEvery(this, POLL_MILLISECONDS) { checkRequest(exchange, folder) }
  }

  /**
   * The platform removes a plugin's extensions as it unloads, and then logs an error for each registration of this host
   * that tries to remove its own again: so they are taken back first.
   */
  private fun disposeBeforeUnload(plugin: PluginDescriptor) {
    ApplicationManager.getApplication().messageBus.connect(this).subscribe(
      DynamicPluginListener.TOPIC,
      UnloadGuard(plugin.pluginId) { WriteAction.run<RuntimeException> { registry?.disposeAll() } }
    )
  }

  private fun applyFrom(
    folder: Path,
    changed: List<String>,
    appFiles: List<String> = emptyList()
  ): ApplyOutcome {
    val current = registry ?: return ApplyOutcome(0, 0, emptyList(), emptyList())
    val next =
      runCatching { readContributions(JsonReader(folder.resolve(CONTRIBUTIONS_FILE).readText()).readDocument()) }
        .getOrElse { return ApplyOutcome(0, 0, emptyList(), listOf("$CONTRIBUTIONS_FILE: ${it.message}")) }
    // As the IDE loads a plugin: a contribution such as a file type changes models that only a write action may touch
    val change = planContributions(atStart, current.keys, wanted, next)
    if (changed.isNotEmpty()) {
      diskResources.refresh(folder, openProjects())
    }
    val outcome = WriteAction.compute<ApplyOutcome, RuntimeException> { current.apply(change) }
    wanted = next
    DevResources.refresh(changed, isProviderChanged = outcome.registered + outcome.disposed > 0)
    reloadLanguages(appFiles)
    reloadSyntaxTrees(changed)
    return outcome
  }

  private fun checkRequest(
    exchange: Path,
    folder: Path
  ) {
    val request = exchange.resolve(REQUEST_FILE)
    if (!Files.isRegularFile(request)) {
      return
    }
    val document = JsonReader(request.readText()).readDocument()
    val stamp = document.member("stamp").doubleOrNull()?.toLong() ?: return
    val isHandled = stamp == handledStamp
    if (isHandled) {
      return
    }
    handledStamp = stamp
    val changed = document.member("resources").stringsOrEmpty()
    val appFiles = document.member("appFiles").stringsOrEmpty()
    // Received now, applied once no modal dialog is open: `dev` then waits instead of reloading the plugin
    val receipt = JsonWriter.write(jsonObject("stamp" to JsonNumber(stamp.toDouble())))
    writeAtomically(exchange.resolve(RECEIPT_FILE), receipt)
    ApplicationManager.getApplication().invokeLater({
      answer(exchange, stamp, applyFrom(folder, changed, appFiles))
    }, ModalityState.nonModal())
  }

  private fun answer(
    exchange: Path,
    stamp: Long,
    outcome: ApplyOutcome
  ) {
    val text =
      JsonWriter.write(
        jsonObject(
          "stamp" to JsonNumber(stamp.toDouble()),
          "registered" to outcome.registered.toJson(),
          "disposed" to outcome.disposed.toJson(),
          "notes" to JsonArray(outcome.notes.map(::JsonString)),
          "errors" to JsonArray(outcome.errors.map(::JsonString))
        )
      )
    writeAtomically(exchange.resolve(ANSWER_FILE), text)
  }

  private fun writeAtomically(
    file: Path,
    text: String
  ) {
    val pending = file.resolveSibling("${file.fileName}.tmp")
    Files.writeString(pending, text)
    Files.move(pending, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)
  }

  /** The platform's lookups of a plugin are internal API; a listener of a point is told the plugin of each extension. */
  private fun ownDescriptor(): PluginDescriptor? {
    val point =
      ApplicationManager.getApplication().extensionArea.getExtensionPointIfRegistered<Any>(STARTUP_POINT) ?: return null
    var found: PluginDescriptor? = null
    val probe = Job(scope.coroutineContext.job)
    point.addExtensionPointListener(
      CoroutineScope(scope.coroutineContext + probe),
      true,
      object : ExtensionPointListener<Any> {
        override fun extensionAdded(
          extension: Any,
          pluginDescriptor: PluginDescriptor
        ) {
          val isOwnExtension = extension.javaClass.classLoader === pluginLoader
          if (isOwnExtension) {
            found = pluginDescriptor
          }
        }
      }
    )
    probe.cancel()
    return found
  }

  private companion object {
    /** Beside the host's settings: what `src/pipeline/host-contract.ts` calls DEV_CONTRIBUTIONS_FILE. */
    const val CONTRIBUTIONS_FILE = "intellij-svelte-dev.json"

    /** The exchange folder `intellij-svelte dev` names (HOTSWAP_PROPERTY of `src/pipeline/host-contract.ts`). */
    const val EXCHANGE_PROPERTY = "intellij.svelte.hotswap"
    const val REQUEST_FILE = "apply.json"
    const val ANSWER_FILE = "applied.json"
    const val RECEIPT_FILE = "received.json"
    const val POLL_MILLISECONDS = 150L

    /** The point of the dev opener, which the jar always registers. */
    const val STARTUP_POINT = "com.intellij.postStartupActivity"
    val log = logger<DevContributions>()
  }
}
