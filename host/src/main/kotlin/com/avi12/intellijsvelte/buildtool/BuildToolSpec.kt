package com.avi12.intellijsvelte.buildtool

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.wire.Field

/** One build tool of the app. [settingsFiles] are relative to the project's folder. */
internal data class BuildToolSpec(
  val provider: String,
  val name: String,
  val settingsFiles: List<String>
) {
  companion object {
    fun parseAll(tools: JsonValue): List<BuildToolSpec> =
      tools.itemsOrEmpty().map {
        BuildToolSpec(
          it.requireString(Field.PROVIDER),
          it.requireString(Field.NAME),
          it.member(Field.SETTINGS_FILES).stringsOrEmpty()
        )
      }
  }
}

/** What to do with the tools the IDE has to make them the ones the app named. */
internal data class BuildToolChanges(
  /** To take back: gone, or renamed (a name is part of what the IDE registered). */
  val removed: Set<String>,
  val added: List<BuildToolSpec>,
  /** Still registered, but with other files to watch. */
  val updated: List<BuildToolSpec>
)

internal fun planChanges(
  current: Map<String, BuildToolSpec>,
  wanted: List<BuildToolSpec>
): BuildToolChanges {
  val byProvider = wanted.associateBy { it.provider }
  val removed = current.keys.filter { byProvider[it]?.name != current[it]?.name }.toSet()
  val (kept, added) = wanted.partition { it.provider in current && it.provider !in removed }
  val updated = kept.filter { current[it.provider]?.settingsFiles != it.settingsFiles }
  return BuildToolChanges(removed, added, updated)
}
