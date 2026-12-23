package com.avi12.intellijsvelte.dev.contributions

import com.avi12.intellijsvelte.dev.compat.Capability
import com.avi12.intellijsvelte.dev.compat.SwapFailure
import com.avi12.intellijsvelte.dev.compat.SwapFailureReason
import com.avi12.intellijsvelte.dev.compat.isPresent
import com.avi12.intellijsvelte.dev.compat.probe
import com.avi12.intellijsvelte.dev.exchange.DevField
import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.dev.pluginLoading
import com.avi12.intellijsvelte.dev.register.ApplyOutcome
import com.avi12.intellijsvelte.dev.register.ContributionRegistry
import com.avi12.intellijsvelte.dev.register.identity
import com.avi12.intellijsvelte.dev.register.loadDependencyPlugins
import com.avi12.intellijsvelte.dev.register.reloadingIndexes
import com.avi12.intellijsvelte.dev.resources.DevResources
import com.avi12.intellijsvelte.dev.resources.diskResources
import com.avi12.intellijsvelte.dev.resources.reloadLanguages
import com.avi12.intellijsvelte.dev.resources.reloadSyntaxTrees
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.projects.openProjects
import com.avi12.intellijsvelte.themes.keepingShownTheme
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.extensions.PluginId
import java.nio.file.Path
import kotlin.io.path.readText

/** One `dev` request: the changed files of the host project's resources and of its app folder. */
internal data class ChangedFiles(
  val resources: List<String>,
  val app: List<String> = emptyList(),
  /** The classes did not arrive, so what the contributions name may not exist. */
  val isCodeOld: Boolean = false,
  /** The classes swapped in a new shape, by source name. */
  val renewed: Map<String, RenewedClass> = emptyMap()
)

private fun capabilitiesFor(
  change: ContributionChange,
  changed: ChangedFiles
): Set<Capability> =
  setOfNotNull(
    Capability.RESOURCES.takeIf { changed.resources.isNotEmpty() },
    Capability.REGISTRATION.takeIf { change.registered.isNotEmpty() },
    Capability.WITHDRAWAL.takeIf { change.withdrawn.isNotEmpty() },
    Capability.INDEXES.takeIf { change.isIndexChange },
    Capability.OWN_POINTS.takeIf { change.registered.any { added -> added.kind == ContributionKind.EXTENSION_POINT } }
  )

private fun failed(failure: SwapFailure) = ApplyOutcome(0, 0, emptyList(), emptyList(), failure = failure)

/** Brings the IDE to what the contributions file says, or leaves it running what it has and says why. */
internal class LiveApplier(
  val registry: ContributionRegistry,
  private var jarHeld: List<Contribution>
) {
  // What the jar holds counts as said before, so one removed while no `dev` ran is noted too
  private var wanted: List<Contribution> = jarHeld

  /** Every class swapped in a new shape since the plugin loaded. */
  private val renewed = mutableMapOf<String, RenewedClass>()

  /** On the UI thread. */
  fun apply(
    folder: Path,
    changed: ChangedFiles
  ): ApplyOutcome {
    renewed += changed.renewed
    // Before anything is planned: what registers below may extend or call one of them
    val missing = loadDependencyPlugins()
    val next =
      runCatching { wantedFrom(folder, changed.isCodeOld) }
        .getOrElse { return ApplyOutcome(0, 0, emptyList(), listOf("$CONTRIBUTIONS_FILE: ${it.message}")) }
    val change = planContributions(jarHeld, registry.keys, wanted, next)
    // Before anything changes: what this build lacks leaves the old code running
    probe(capabilitiesFor(change, changed)) { isPresent(it, pluginLoader) }?.let { return failed(it) }
    return runCatching { reloadingIndexes(change.isIndexChange) { carryOut(folder, next, change, changed) } }
      .map { it.copy(errors = missing + it.errors) }
      .getOrElse { failed(SwapFailure(SwapFailureReason.APPLY_FAILED, it.toString())) }
  }

  private fun wantedFrom(
    folder: Path,
    isCodeOld: Boolean
  ): List<Contribution> {
    if (isCodeOld) {
      return wanted
    }
    val document = JsonReader(folder.resolve(CONTRIBUTIONS_FILE).readText()).readDocument()
    showIdentity(document.member(DevField.IDENTITY))
    pluginLoading.link(document.member(DevField.LINKS).stringsOrEmpty().map(PluginId::getId))
    return readContributions(document).map { it.renewedBy(renewed) }
  }

  private fun showIdentity(declared: JsonValue) {
    val name = declared.member(DevField.NAME).stringOrNull()
    val version = declared.member(DevField.VERSION).stringOrNull()
    val isDeclared = name != null || version != null
    if (isDeclared) {
      identity.show(registry.plugin, name, version)
    }
  }

  private fun carryOut(
    folder: Path,
    next: List<Contribution>,
    change: ContributionChange,
    changed: ChangedFiles
  ): ApplyOutcome {
    val resources = changed.resources
    if (resources.isNotEmpty()) {
      diskResources.refresh(folder, openProjects())
    }
    // As the IDE loads a plugin: a contribution such as a file type changes models that only a write action may touch
    val outcome = keepingShownTheme { WriteAction.compute<ApplyOutcome, RuntimeException> { registry.apply(change) } }
    jarHeld = jarHeld - outcome.withdrawn.toSet()
    val hasFailed = outcome.failure != null
    if (hasFailed) {
      return outcome
    }
    wanted = next
    DevResources.refresh(resources, isProviderChanged = outcome.registered + outcome.disposed > 0)
    reloadLanguages(changed.app)
    reloadSyntaxTrees(resources)
    // Which files a structure provider covers is in the settings, and an open Structure view keeps its builder
    if (DevResources.isSettings(resources)) {
      WriteAction.run<RuntimeException> { registry.rebuildStructureViews() }
    }
    return outcome
  }

  companion object {
    /** Beside the host's settings: what `src/pipeline/host-contract.ts` calls DEV_CONTRIBUTIONS_FILE. */
    const val CONTRIBUTIONS_FILE = "intellij-svelte-dev.json"
  }
}
