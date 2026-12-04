package com.avi12.intellijsvelte.web.runtime

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.options.Configurable
import com.intellij.openapi.options.SearchableConfigurable
import com.intellij.openapi.options.ShowSettingsUtil
import com.intellij.openapi.project.Project

/**
 * Opens the Settings dialog on the plugin's first page, after this returns since the dialog is modal; false when the
 * plugin has none. UI thread.
 */
internal fun openOptionsPage(project: Project): Boolean {
  val loader = RuntimeEnvironment::class.java.classLoader
  val pages =
    Configurable.PROJECT_CONFIGURABLE.getExtensions(project).toList() +
      Configurable.APPLICATION_CONFIGURABLE.extensionList
  val id = pages.firstOrNull { it.pluginDescriptor.pluginClassLoader === loader }?.id ?: return false
  ApplicationManager.getApplication().invokeLater {
    ShowSettingsUtil.getInstance().showSettingsDialog(
      project,
      { it is SearchableConfigurable && it.id == id },
      null
    )
  }
  return true
}
