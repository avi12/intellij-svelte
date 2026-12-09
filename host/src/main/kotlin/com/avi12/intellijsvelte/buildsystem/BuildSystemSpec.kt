package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.externalSystem.model.ProjectSystemId

/**
 * One build system of the plugin. Its name and project file are read from the settings at every use, so an edit of
 * them applies to the running IDE.
 */
internal class BuildSystemSpec(
  val provider: String,
  private val systemId: String
) {
  private val settings: ProviderSpec?
    get() = LanguageKind.BUILD_SYSTEM.providers.firstOrNull { it.provider == provider }

  private fun setting(field: String): String? =
    settings
      ?.settings
      ?.member(field)
      ?.stringOrNull()

  val title: String get() = setting(Field.NAME) ?: provider

  val projectFile: String? get() = setting(Field.PROJECT_FILE)

  val id: ProjectSystemId get() = ProjectSystemId(systemId, title)
}
