package com.avi12.intellijsvelte.terminal

import com.avi12.intellijsvelte.capabilities.CapabilitySource
import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.project.Project

private const val NOT_BUILT_IN =
  "This plugin was built without the terminal: import it from \"intellij-svelte/terminal\" and build again"

/**
 * A plugin built without the terminal: its build found no import of `intellij-svelte/terminal`, so the host was
 * compiled without the terminal plugin. `src/terminal` holds the other build's.
 */
internal val terminalSource: (Project) -> CapabilitySource =
  { _ -> CapabilitySource(Capability.TERMINAL, whyMissing = { NOT_BUILT_IN }) }

/** Never reached: whoever uses the tabs asks [terminalSource] first. */
internal fun Project.terminalTabs(): TerminalTabs = error("$name: $NOT_BUILT_IN")
