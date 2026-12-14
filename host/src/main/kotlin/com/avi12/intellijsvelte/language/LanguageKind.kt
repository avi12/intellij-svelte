package com.avi12.intellijsvelte.language

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * The language features the app may provide: [property] is the key of `intellij-svelte.properties` the build lists
 * the kind's providers under (as `src/pipeline/kinds/<kind>.ts` names it), [messageType] what the host asks them with.
 */
internal enum class LanguageKind(
  val property: String,
  val messageType: String
) {
  DIAGNOSTICS("diagnostics", MessageType.DIAGNOSE),
  HIGHLIGHTING("highlighting", MessageType.HIGHLIGHTING),
  INLAYS("inlays", MessageType.INLAYS),
  PREVIEWS("previews", MessageType.PREVIEWS),
  COMPLETION("completion", MessageType.COMPLETE),
  INLINE_COMPLETION("inlineCompletion", MessageType.INLINE_COMPLETE),
  HOVER("hover", MessageType.HOVER),
  REFERENCES("references", MessageType.REFERENCES),
  SPELLING("spelling", MessageType.SPELLING_RANGES),
  INTENTIONS("intentions", MessageType.INTENTIONS),
  POSTFIX("postfix", MessageType.EXPAND_POSTFIX),
  RENAME("rename", MessageType.PREPARE_RENAME),
  REFACTORING("refactoring", MessageType.REFACTOR),
  FORMATTER("formatter", MessageType.FORMAT_DOCUMENT),
  FOLDING("folding", MessageType.FOLDING_RANGES),
  MARKERS("markers", MessageType.LINE_MARKERS),
  GUTTER_TEXT("gutterText", MessageType.GUTTER_TEXT),
  BANNER("banner", MessageType.BANNER),
  STRUCTURE("structure", MessageType.DOCUMENT_SYMBOLS),
  COLORS("colors", MessageType.DOCUMENT_COLORS),
  SYMBOLS("symbols", MessageType.WORKSPACE_SYMBOLS),
  SEARCH("search", MessageType.SEARCH),
  TREE("tree", MessageType.TREE_DECORATIONS),
  COLUMN("column", MessageType.LOG_COLUMN_VALUES),
  VCS("vcs", MessageType.VCS_CHANGES),
  BUILD_SYSTEM("buildsystem", MessageType.RESOLVE_BUILD_PROJECT),
  TYPING("typing", MessageType.TYPED),
  EDITOR_ACTIONS("editorActions", MessageType.EDITOR_RANGES),
  ICONS("icons", MessageType.FILE_ICON),
  SIGNATURE_HELP("signatureHelp", MessageType.SIGNATURE_HELP),
  CODE_VISION("codeVision", MessageType.CODE_VISION),
  CONSOLE_LINKS("consoleLinks", MessageType.CONSOLE_LINKS),
  TESTS("tests", MessageType.RELATED_TEST_FILES),
  RUN_ANYTHING("runAnything", MessageType.RUN_ANYTHING_SUGGEST),
  SERVICES("services", MessageType.SERVICE_ITEMS),
  BEFORE_RUN("beforeRun", MessageType.BEFORE_RUN_TASK),
  SURROUND("surround", MessageType.EXPAND_SURROUND),
  TEMPLATE_FUNCTIONS("templateFunctions", MessageType.TEMPLATE_FUNCTION),
  HIERARCHY("hierarchy", MessageType.HIERARCHY);

  /** Every provider of this kind; read once, since the properties are part of the plugin. */
  val providers: List<ProviderSpec> by HostSettings.derived { ProviderSpec.parseAll(HostSettings.valueOf(property)) }

  private val refreshCount = AtomicInteger()
  private val wideRefreshCount = AtomicInteger()
  private val providerRefreshCounts = ConcurrentHashMap<String, AtomicInteger>()

  /** How many times the app asked for this kind (or any provider of it) to be asked again; an older count is stale. */
  val refreshes: Int get() = refreshCount.get()

  /**
   * How many times the app asked for this [provider] to be asked again, by itself or with the whole kind: a provider
   * that was not named keeps its answers when another is refreshed.
   */
  fun refreshesOf(provider: String): Int = wideRefreshCount.get() + (providerRefreshCounts[provider]?.get() ?: 0)

  /** Makes what was kept stale: for the one [provider] when named, else for every provider of the kind. */
  fun refresh(provider: String? = null) {
    refreshCount.incrementAndGet()
    when (provider) {
      null -> wideRefreshCount.incrementAndGet()
      else -> providerRefreshCounts.computeIfAbsent(provider) { AtomicInteger() }.incrementAndGet()
    }
  }

  /** The providers of the project, for a kind that is not about one file; none where the plugin is not active. */
  fun active(project: Project): List<ProviderSpec> {
    val isActive = project.service<ProjectGateService>().isActive
    return providers.takeIf { isActive }.orEmpty()
  }

  /** The providers to ask about a file with this name; none for most files, so the app is not even started. */
  fun covering(
    project: Project,
    fileName: String
  ): List<ProviderSpec> = active(project).filter { it.covers(fileName) }

  companion object {
    /** The kind the wire names, or null. */
    fun named(property: String): LanguageKind? = entries.firstOrNull { it.property == property }
  }
}
