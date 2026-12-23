package com.avi12.intellijsvelte.capabilities

import com.avi12.intellijsvelte.terminal.terminalSource
import com.avi12.intellijsvelte.webview.page.browserSource
import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.Disposable
import com.intellij.openapi.project.DumbService
import com.intellij.openapi.project.Project

/** What the author of a plugin reads when a call had no index to read. */
internal const val NO_INDEX =
  "This project has no index now: ask hasCapability(\"index\"), or call again when onCapabilityChanged says it has one"

/** Tells [onChange], from any thread, after each change, for as long as [parent] lives. */
internal typealias ChangeListening = (parent: Disposable, onChange: () -> Unit) -> Unit

/**
 * Where one capability of a project is read.
 *
 * @property capability Its name, from `Capability`.
 * @property whyMissing Why the project does not have it now, as the plugin's author reads it, or null when it has it. It
 *   is asked often and from any thread.
 * @property listen How to hear of a change, or null when it never changes while the IDE runs.
 */
internal class CapabilitySource(
  val capability: String,
  val whyMissing: () -> String?,
  val listen: ChangeListening? = null
)

/** The project's index. The IDE may still be building one, or build none for as long as the project is open. */
private fun indexSource(project: Project): CapabilitySource =
  CapabilitySource(
    Capability.INDEX,
    whyMissing = { NO_INDEX.takeIf { DumbService.isDumb(project) } },
    listen = { parent, onChange ->
      project.messageBus.connect(parent).subscribe(
        DumbService.DUMB_MODE,
        object : DumbService.DumbModeListener {
          override fun enteredDumbMode() = onChange()

          override fun exitDumbMode() = onChange()
        }
      )
    }
  )

/** Every capability of a project: the one table of them. A new one is a row here and a name in `capability.ts`. */
internal fun capabilitySources(project: Project): List<CapabilitySource> =
  listOf(indexSource(project), browserSource(), terminalSource(project))
