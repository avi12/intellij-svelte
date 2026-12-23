package com.avi12.intellijsvelte.terminal

import com.avi12.intellijsvelte.actions.ActionIcons
import com.avi12.intellijsvelte.capabilities.CapabilitySource
import com.avi12.intellijsvelte.capabilities.CapabilityUnavailableException
import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.openapi.wm.ex.ToolWindowManagerListener
import com.intellij.terminal.ui.TerminalWidget
import com.intellij.ui.content.Content
import org.jetbrains.plugins.terminal.TerminalToolWindowFactory
import org.jetbrains.plugins.terminal.TerminalToolWindowManager
import org.jetbrains.plugins.terminal.shellStartupOptions

private const val NO_TERMINAL =
  "This IDE has no Terminal tool window: enable the Terminal plugin in Settings | Plugins"

/** The Terminal tool window, from any thread. The default project, which only the New Project wizard uses, has none. */
private fun terminalWindowOf(project: Project): ToolWindow? =
  when {
    project.isDefault -> null
    else -> ToolWindowManager.getInstance(project).getToolWindow(TerminalToolWindowFactory.TOOL_WINDOW_ID)
  }

/**
 * The terminal of a project: its tool window, which the IDE adds a while after the project opened, if it has the
 * plugin.
 */
internal fun terminalSource(project: Project): CapabilitySource =
  CapabilitySource(
    Capability.TERMINAL,
    whyMissing = { NO_TERMINAL.takeIf { terminalWindowOf(project) == null } },
    listen = { parent, onChange ->
      project.messageBus.connect(parent).subscribe(
        ToolWindowManagerListener.TOPIC,
        object : ToolWindowManagerListener {
          override fun toolWindowsRegistered(
            ids: List<String>,
            toolWindowManager: ToolWindowManager
          ) = onChange()

          override fun toolWindowUnregistered(
            id: String,
            toolWindow: ToolWindow
          ) = onChange()
        }
      )
    }
  )

/**
 * The tabs of one project's Terminal tool window, through the terminal plugin's public API: a tab the app opens runs
 * the user's shell (in [TerminalOpening.workingDirectory], with its variables) and types the command line into it,
 * so aliases, `.cmd` launchers and the user's profile work as in a tab they opened. UI thread only.
 */
private class ProjectTerminalTabs(
  private val project: Project
) : TerminalTabs {
  private val manager: TerminalToolWindowManager
    get() = TerminalToolWindowManager.getInstance(project)

  private val ids: TerminalIds
    get() = project.service<TerminalIds>()

  private fun window(): ToolWindow =
    terminalWindowOf(project) ?: throw CapabilityUnavailableException(Capability.TERMINAL, NO_TERMINAL)

  override fun open(opening: TerminalOpening): TerminalEntry {
    val window = window()
    val options =
      shellStartupOptions(opening.workingDirectory ?: project.basePath) { builder ->
        if (opening.environment.isNotEmpty()) {
          builder.envVariables(System.getenv() + opening.environment)
        }
      }
    val parent = Disposer.newDisposable("intellij-svelte terminal ${opening.name}")
    val widget = manager.terminalRunner.startShellTerminalWidget(parent, options, true)
    val content = manager.newTab(window, widget)
    Disposer.register(content, parent)
    content.displayName = opening.name
    ActionIcons.of(opening.icon)?.let { content.icon = it }
    opening.commandLine?.let(widget::sendCommandToExecute)
    reveal(window, content, widget, opening.isFocused)
    return entryOf(widget, content)
  }

  override fun list(): List<TerminalEntry> = tabs().map { (content, widget) -> entryOf(widget, content) }

  override fun show(
    terminalId: String,
    isFocused: Boolean
  ) {
    val (content, widget) = tabOf(terminalId)
    reveal(window(), content, widget, isFocused)
  }

  override fun send(
    terminalId: String,
    input: TerminalInput
  ) {
    val (_, widget) = tabOf(terminalId)
    val bytes = input.bytes()
    // Until the session starts (it waits for the tab to show) this queues the text
    widget.ttyConnectorAccessor.executeWithTtyConnector { it.write(bytes) }
  }

  override fun close(terminalId: String) {
    val (content, _) = tabOf(terminalId)
    manager.closeTab(content)
  }

  private fun reveal(
    window: ToolWindow,
    content: Content,
    widget: TerminalWidget,
    isFocused: Boolean
  ) {
    window.contentManager.setSelectedContent(content, isFocused)
    if (isFocused) {
      window.activate { widget.requestFocus() }
      return
    }
    window.show()
  }

  private fun tabs(): List<Pair<Content, TerminalWidget>> =
    window().contentManager.contents.mapNotNull { content ->
      TerminalToolWindowManager.findWidgetByContent(content)?.let { content to it }
    }

  private fun tabOf(terminalId: String): Pair<Content, TerminalWidget> =
    tabs().firstOrNull { (_, widget) -> ids.peek(widget) == terminalId }
      ?: error("No terminal has the id $terminalId: it was closed. Find one with terminals.find(name)")

  private fun entryOf(
    widget: TerminalWidget,
    content: Content
  ): TerminalEntry =
    TerminalEntry(
      terminalId = ids.idOf(widget, content),
      name = content.displayName.orEmpty(),
      isRunning = widget.ttyConnector?.isConnected ?: true
    )
}

/** The project's terminal tabs, through the terminal plugin this build compiled against. */
internal fun Project.terminalTabs(): TerminalTabs = ProjectTerminalTabs(this)
