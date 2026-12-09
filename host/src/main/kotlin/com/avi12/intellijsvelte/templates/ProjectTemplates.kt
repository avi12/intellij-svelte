package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.language.SettingsEntries
import com.avi12.intellijsvelte.wire.Field
import com.intellij.icons.AllIcons
import javax.swing.Icon

/** What the build says of every project template, wherever the IDE lists it. */
internal object ProjectTemplates {
  private val entries = SettingsEntries("projectTemplates")

  fun titleOf(template: String): String = entries.textOf(template, Field.TITLE) ?: template

  fun descriptionOf(template: String): String? = entries.textOf(template, Field.DESCRIPTION)

  fun iconOf(template: String): Icon =
    entries.textOf(template, Field.ICON)?.let(IconResolver::resolve) ?: AllIcons.Nodes.Module
}
