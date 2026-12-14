package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.project.Project

/** The ids and names of one search entrypoint, the same for its items and for its tab. */
internal object SearchProviders {
  /** Unique across plugins: two plugins of this framework may each have a `notes.search.ts`. */
  fun idOf(provider: String): String = "$hostPluginId.search.$provider"

  /** The entrypoint's spec while the plugin is active in the project; null otherwise. */
  fun specOf(
    project: Project?,
    provider: String
  ): ProviderSpec? = project?.let { LanguageKind.SEARCH.active(it) }?.firstOrNull { it.provider == provider }

  /** The tab's name: the entrypoint's `title`. */
  fun titleOf(spec: ProviderSpec): String = spec.settings.member(Field.TITLE).stringOrNull() ?: spec.provider
}
