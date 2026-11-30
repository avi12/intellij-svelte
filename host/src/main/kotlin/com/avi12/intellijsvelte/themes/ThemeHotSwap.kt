package com.avi12.intellijsvelte.themes

import com.avi12.intellijsvelte.ide.HostSettings
import com.intellij.ide.plugins.DynamicPluginListener
import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.ide.ui.LafManager
import com.intellij.ide.util.PropertiesComponent
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager

/**
 * Keeps a theme of the plugin on screen across a development reload: the IDE leaves a theme whose plugin unloads, so
 * its id is noted before the unload and the new version of it is chosen again once the plugin is back.
 */
internal object ThemeHotSwap {
  private const val NOTED = "intellij.svelte.theme.noted"

  /** The keys the theme kinds write their ids under (`src/pipeline/kinds/theme.ts`). */
  private val SETTINGS = listOf("themes.theme", "themes.styledTheme")

  private val ids by lazy { ownThemeIds(SETTINGS.map(HostSettings::valueOf)) }

  /** Chooses the noted theme again; for the UI thread. */
  fun restore() {
    val properties = PropertiesComponent.getInstance()
    val noted = properties.getValue(NOTED) ?: return
    val manager = LafManager.getInstance()
    val theme = manager.installedThemes.firstOrNull { it.id == noted } ?: return
    properties.unsetValue(NOTED)
    manager.setCurrentLookAndFeel(theme, false)
    manager.updateUI()
  }

  /** Notes the theme on screen when this plugin is about to unload, for as long as [parent] lives. */
  fun noteBeforeUnload(parent: Disposable) {
    val loader = ThemeHotSwap::class.java.classLoader
    ApplicationManager.getApplication().messageBus.connect(parent).subscribe(
      DynamicPluginListener.TOPIC,
      object : DynamicPluginListener {
        override fun beforePluginUnload(
          pluginDescriptor: IdeaPluginDescriptor,
          isUpdate: Boolean
        ) {
          val isOwnPlugin = pluginDescriptor.pluginClassLoader === loader
          if (!isOwnPlugin) {
            return
          }
          val manager = LafManager.getInstance()
          val current = manager.currentUIThemeLookAndFeel ?: return
          if (current.id !in ids) {
            return
          }
          PropertiesComponent.getInstance().setValue(NOTED, current.id)
          // The IDE removes the theme's colour scheme before the theme, and complains while the theme is still shown
          val stand = (manager.defaultDarkLaf.takeIf { current.isDark } ?: manager.defaultLightLaf) ?: return
          manager.setCurrentLookAndFeel(stand, false)
          manager.updateUI()
        }
      }
    )
  }
}
