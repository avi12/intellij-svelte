package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.ide.HostSettings
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.ActionManager
import com.intellij.openapi.diagnostic.logger
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The groups of the IDE the plugin's `plugin.xml` adds to, which the build lists under `actionGroups` in the
 * host's properties. The build can check the plugin's own groups; whether a group of the IDE exists only this IDE
 * knows, so it is checked here, once, and a missing one is named in the log instead of an action silently not
 * appearing.
 */
internal object ActionGroups {
  private const val PROPERTY = "actionGroups"
  private const val SEPARATOR = ","
  private val isChecked = AtomicBoolean()

  fun parse(value: String?): List<String> =
    value
      .orEmpty()
      .split(SEPARATOR)
      .map { it.trim() }
      .filter { it.isNotEmpty() }
      .distinct()

  fun missing(
    wanted: List<String>,
    isGroup: (String) -> Boolean
  ): List<String> = wanted.filterNot(isGroup)

  fun describe(missing: List<String>): String =
    "This IDE has no action group ${missing.joinToString { "\"$it\"" }}: the actions and groups the plugin adds " +
      "there will not appear. Check `group` in the action entrypoints, and `actionGroups` and " +
      "`externalActionGroups` in intellij-svelte.config.ts."

  fun warnOfMissing() {
    if (!isChecked.compareAndSet(false, true)) {
      return
    }
    val manager = ActionManager.getInstance()
    val missing = missing(parse(HostSettings.valueOf(PROPERTY))) { manager.getAction(it) is ActionGroup }
    if (missing.isNotEmpty()) {
      logger<ActionGroups>().warn(describe(missing))
    }
  }
}
