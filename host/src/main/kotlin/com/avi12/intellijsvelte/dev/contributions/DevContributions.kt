package com.avi12.intellijsvelte.dev.contributions

import com.avi12.intellijsvelte.dev.HOTSWAP_PROPERTY
import com.avi12.intellijsvelte.dev.PlatformOverrides
import com.avi12.intellijsvelte.dev.SwapRedraw
import com.avi12.intellijsvelte.dev.UnloadGuard
import com.avi12.intellijsvelte.dev.exchange.DevField
import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.avi12.intellijsvelte.dev.exchange.isLeftOver
import com.avi12.intellijsvelte.dev.exchange.pollEvery
import com.avi12.intellijsvelte.dev.exchange.showNotice
import com.avi12.intellijsvelte.dev.exchange.showStartFailure
import com.avi12.intellijsvelte.dev.lookup.refreshOpenLookups
import com.avi12.intellijsvelte.dev.register.ApplyOutcome
import com.avi12.intellijsvelte.dev.register.ContributionRegistry
import com.avi12.intellijsvelte.dev.register.updateSource
import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.dev.welcomeGuests
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.ownPluginDescriptor
import com.intellij.ide.plugins.DynamicPluginListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CoroutineScope
import java.lang.management.ManagementFactory
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption
import kotlin.io.path.readText

/**
 * In a development run, registers the descriptor's contributions the jar leaves out (`tooling/crates/toolchain/src/descriptor/split.rs`)
 * and applies each edit `intellij-svelte dev` hands over through the exchange folder (`src/dev/reload/live-apply.ts`): what
 * changed is disposed and registered again, the settings and icons are read anew, and the answer says what happened.
 */
@Service(Service.Level.APP)
internal class DevContributions(
  private val scope: CoroutineScope
) : Disposable {
  private var applier: LiveApplier? = null
  private val platformOverrides by lazy { PlatformOverrides.find(javaClass.classLoader) }

  @Volatile private var handledStamp = 0L

  /**
   * Registers the contributions once per load of the plugin, then runs [then]; both on the UI thread, once no modal
   * dialog is open, since the IDE changes its models only then.
   */
  fun start(then: () -> Unit) {
    ApplicationManager.getApplication().invokeLater({
      val isStarted = applier != null
      if (!isStarted) {
        begin()
      }
      then()
    }, ModalityState.nonModal())
  }

  fun projectOpened(project: Project) {
    ApplicationManager.getApplication().invokeLater(
      { applier?.registry?.projectOpened(project) },
      ModalityState.nonModal()
    )
  }

  override fun dispose() = Unit

  private fun begin() {
    val folder = DevResources.folder ?: return
    val plugin =
      ownPluginDescriptor(scope)
        ?: return log.warn("The dev opener is not registered, so no contributions apply live")
    pinUpdateSource(plugin)
    val bundled = DevContributions::class.java.getResource("/${LiveApplier.CONTRIBUTIONS_FILE}")?.readText()
    val jarHeld =
      bundled
        ?.let { readContributions(JsonReader(it).readDocument()) }
        .orEmpty()
        .filter { it.isStatic }
    val created = LiveApplier(ContributionRegistry(plugin, this, scope), jarHeld)
    applier = created
    disposeBeforeUnload(plugin)
    // The contributions file counts as changed, so the resources are read from disk before anything registers
    val outcome = created.apply(folder, ChangedFiles(listOf(LiveApplier.CONTRIBUTIONS_FILE)))
    outcome.failure?.let {
      log.warn("Nothing applied live: ${it.reason.wireName} ${it.detail}")
      showStartFailure(it)
    }
    log.info("Registered ${outcome.registered} contributions of the descriptor live")
    outcome.errors.forEach { log.warn("A contribution did not register: $it") }
    val exchange = DevProperties.valueOf(EXCHANGE_PROPERTY)?.let { Path.of(it) } ?: return
    welcomeGuests(this, exchange)
    pollEvery(this, POLL_MILLISECONDS) { checkRequest(exchange, folder) }
  }

  /** An IDE without the platform API this reads lacks the class: the warning it avoids stays, nothing breaks. */
  private fun pinUpdateSource(plugin: PluginDescriptor) {
    runCatching { updateSource.pin(plugin.pluginId) }
      .onFailure { log.info("The update source of ${plugin.pluginId} was not recorded: $it") }
  }

  /**
   * The platform removes a plugin's extensions as it unloads, and then logs an error for each registration of this host
   * that tries to remove its own again: so they are taken back first.
   */
  private fun disposeBeforeUnload(plugin: PluginDescriptor) {
    ApplicationManager.getApplication().messageBus.connect(this).subscribe(
      DynamicPluginListener.TOPIC,
      UnloadGuard(plugin.pluginId) { WriteAction.run<RuntimeException> { applier?.registry?.disposeAll() } }
    )
  }

  private fun checkRequest(
    exchange: Path,
    folder: Path
  ) {
    platformOverrides?.invoke(exchange)
    SwapRedraw.check(exchange)
    val request = exchange.resolve(REQUEST_FILE)
    if (!Files.isRegularFile(request)) {
      return
    }
    val document = JsonReader(request.readText()).readDocument()
    val stamp = document.member(DevField.STAMP).doubleOrNull()?.toLong() ?: return
    val isHandled = stamp == handledStamp || isLeftOver(stamp, ManagementFactory.getRuntimeMXBean().startTime)
    if (isHandled) {
      return
    }
    handledStamp = stamp
    val changed = document.member(DevField.RESOURCES).stringsOrEmpty()
    val appFiles = document.member(DevField.APP_FILES).stringsOrEmpty()
    val isCodeOld = document.member(DevField.IS_CODE_OLD).booleanOrNull() ?: false
    val renewed = renewedClasses(document.member(DevField.REDEFINED), stamp)
    // Received now, applied once no modal dialog is open: `dev` then waits instead of reloading the plugin
    val receipt = JsonWriter.write(jsonObject(DevField.STAMP to JsonNumber(stamp.toDouble())))
    writeAtomically(exchange.resolve(RECEIPT_FILE), receipt)
    ApplicationManager.getApplication().invokeLater({
      val nothing = ApplyOutcome(0, 0, emptyList(), emptyList())
      val isNotice = showNotice(document)
      val current = applier.takeUnless { isNotice }
      val outcome = current?.apply(folder, ChangedFiles(changed, appFiles, isCodeOld, renewed)) ?: nothing
      answer(exchange, stamp, outcome)
      refreshOpenLookups()
    }, ModalityState.nonModal())
  }

  private fun answer(
    exchange: Path,
    stamp: Long,
    outcome: ApplyOutcome
  ) {
    val failure =
      outcome.failure?.let {
        val reported =
          jsonObject(
            DevField.REASON to JsonString(it.reason.wireName),
            DevField.DETAIL to JsonString(it.detail)
          )
        DevField.FAILURE to reported
      }
    val members =
      listOfNotNull(
        DevField.STAMP to JsonNumber(stamp.toDouble()),
        DevField.REGISTERED to outcome.registered.toJson(),
        DevField.DISPOSED to outcome.disposed.toJson(),
        DevField.NOTES to JsonArray(outcome.notes.map(::JsonString)),
        DevField.ERRORS to JsonArray(outcome.errors.map(::JsonString)),
        failure
      )
    val text = JsonWriter.write(JsonObject(members.toMap()))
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

  private companion object {
    const val EXCHANGE_PROPERTY = HOTSWAP_PROPERTY
    const val REQUEST_FILE = "apply.json"
    const val ANSWER_FILE = "applied.json"
    const val RECEIPT_FILE = "received.json"
    const val POLL_MILLISECONDS = 150L
    val log = logger<DevContributions>()
  }
}

/** The classes a request says were swapped in a new shape: source names with the names they now have. */
private fun renewedClasses(
  redefined: JsonValue,
  stamp: Long
): Map<String, RenewedClass> =
  (redefined as? JsonObject)
    ?.members
    .orEmpty()
    .mapNotNull { (source, name) -> name.stringOrNull()?.let { source to RenewedClass(it, stamp) } }
    .toMap()
