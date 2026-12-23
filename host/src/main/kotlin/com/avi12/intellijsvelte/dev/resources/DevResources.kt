package com.avi12.intellijsvelte.dev.resources

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.language.documents.askProvidersAgain
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.projects.openProjects
import com.intellij.ide.projectView.ProjectView
import com.intellij.ide.ui.UISettings
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.IconLoader
import com.intellij.openapi.wm.ToolWindowAnchor
import com.intellij.openapi.wm.ToolWindowEP
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.openapi.wm.ex.ToolWindowManagerListener
import com.intellij.psi.PsiManager
import com.intellij.psi.codeStyle.CodeStyleSettingsManager
import com.intellij.ui.EditorNotifications
import java.awt.Window
import java.nio.file.Files
import java.nio.file.Path
import java.util.Properties

/**
 * In a development run, the host project's resources on disk: the host reads its settings and its icons from there,
 * so `intellij-svelte dev` can apply an edit of them without rebuilding the jar the IDE loaded. Outside one, nothing.
 */
internal object DevResources {
  /** The host project's resources folder, which `intellij-svelte dev` names (`src/pipeline/host-contract.ts`). */
  private const val RESOURCES_PROPERTY = "intellij.svelte.resources"
  private const val SETTINGS_FILE = "intellij-svelte.properties"
  private val IMAGE = Regex("""\.(?:svg|png)$""")

  val folder: Path?
    get() {
      val named = DevProperties.valueOf(RESOURCES_PROPERTY) ?: return null
      return Path.of(named)
    }

  /** The host project the resources folder (`src/main/resources`) is in. */
  val hostProject: Path? get() = folder?.parent?.parent?.parent

  /** The file a resource path (`/icons/run.svg`) names, when a development run has it on disk. */
  fun file(resource: String): Path? = folder?.resolve(resource.removePrefix("/"))?.takeIf { Files.isRegularFile(it) }

  /** The settings as the disk has them, in a development run. */
  fun settings(): Properties? = folder?.let { settingsStore().properties(it.resolve(SETTINGS_FILE)) }

  /** Counts the times the settings were read again, so a value derived from them knows to compute anew. */
  fun settingsGeneration(): Int = folder?.let { settingsStore().generation } ?: 0

  fun isSettings(changed: List<String>): Boolean = SETTINGS_FILE in changed

  /**
   * After `dev` changed resources or contributions: reads the settings and icons again, and repaints what shows them,
   * asking the providers again when the settings or the registered providers changed.
   */
  fun refresh(
    changed: List<String>,
    isProviderChanged: Boolean
  ) {
    val isSettingsChanged = isSettings(changed)
    if (isSettingsChanged) {
      settingsStore().reload()
    }
    val isPresentationStale = isSettingsChanged || isProviderChanged
    if (isPresentationStale) {
      // The editor asks the tab colour providers again for every open file when the UI settings change
      UISettings.getInstance().fireUISettingsChanged()
    }
    if (changed.any { IMAGE.containsMatchIn(it) }) {
      IconLoader.clearCache()
    }
    for (project in openProjects()) {
      ProjectView.getInstance(project).refresh()
      // The editors' folding, markers, inlays and banners, and the open views, follow providers added, removed or
      // given other files
      if (isPresentationStale) {
        // The IDE keeps what it injected into a file until the file changes
        WriteAction.run<RuntimeException> { PsiManager.getInstance(project).dropPsiCaches() }
        askProvidersAgain(project)
        project.service<ProviderChanges>().changed()
      } else {
        EditorNotifications.getInstance(project).updateAllNotifications()
      }
      // Tab colours and tooltips are kept per open file until its presentation is asked for again
      val editors = project.service<FileEditorManager>()
      editors.openFiles.forEach(editors::updateFilePresentation)
      refreshToolWindowIcons(project)
      if (isPresentationStale) {
        // Editors keep the indentation a code style gave them until they are told it changed
        CodeStyleSettingsManager.getInstance(project).notifyCodeStyleSettingsChanged()
      }
    }
    for (window in Window.getWindows()) {
      window.repaint()
    }
  }

  /**
   * As the IDE registers a tool window of this plugin, which it does asynchronously, shows what its entrypoint says:
   * the icon on disk, and the side, which the IDE would otherwise take from the layout it remembers by id.
   */
  fun watchToolWindows(project: Project) {
    project.messageBus.connect(project).subscribe(
      ToolWindowManagerListener.TOPIC,
      object : ToolWindowManagerListener {
        override fun toolWindowsRegistered(
          ids: List<String>,
          toolWindowManager: ToolWindowManager
        ) {
          for (bean in ownToolWindows().filter { it.id in ids && it.anchor != null }) {
            val anchor = ToolWindowAnchor.fromText(bean.anchor)
            toolWindowManager.invokeLater { toolWindowManager.getToolWindow(bean.id)?.setAnchor(anchor, null) }
          }
          refreshToolWindowIcons(project)
        }
      }
    )
  }

  /** The IDE loads a tool window's icon from the jar it started with; a development run shows the one on disk. */
  fun refreshToolWindowIcons(project: Project) {
    val manager = ToolWindowManager.getInstance(project)
    for (bean in ownToolWindows()) {
      val icon = bean.icon?.let(IconResolver::resolve) ?: continue
      manager.invokeLater { manager.getToolWindow(bean.id)?.setIcon(icon) }
    }
  }

  private fun ownToolWindows() =
    ToolWindowEP.EP_NAME.extensionList.filter { it.pluginDescriptor.pluginClassLoader === pluginLoader }
}

/** The settings a development run read from disk, held until `dev` says they changed. */
@Service(Service.Level.APP)
internal class DevSettingsStore {
  @Volatile private var loaded: Properties? = null

  @Volatile var generation: Int = 0
    private set

  fun properties(file: Path): Properties =
    loaded ?: Properties().also { read ->
      if (Files.isRegularFile(file)) {
        Files.newBufferedReader(file).use(read::load)
      }
      loaded = read
    }

  fun reload() {
    loaded = null
    generation += 1
  }
}

private fun settingsStore(): DevSettingsStore = ApplicationManager.getApplication().service<DevSettingsStore>()
