package com.avi12.intellijsvelte.language

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.providers.ProviderSpec

/** What `intellij-svelte.properties` says under [key] of each entrypoint; read again when `dev` applies an edit. */
internal class SettingsEntries(
  private val key: String
) {
  private val specs by HostSettings.derived { ProviderSpec.parseAll(HostSettings.valueOf(key)) }

  fun of(entry: String): JsonValue? = specs.firstOrNull { it.provider == entry }?.settings

  fun textOf(
    entry: String,
    field: String
  ): String? = of(entry)?.member(field)?.stringOrNull()
}
