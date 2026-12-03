package com.avi12.intellijsvelte.dev

import com.intellij.ide.plugins.DynamicPluginListener
import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.openapi.extensions.PluginId

/**
 * Runs [takeBack] when the plugin [own] is about to unload, before the platform removes its extensions, and for no
 * other plugin.
 */
internal class UnloadGuard(
  private val own: PluginId,
  private val takeBack: () -> Unit
) : DynamicPluginListener {
  override fun beforePluginUnload(
    pluginDescriptor: IdeaPluginDescriptor,
    isUpdate: Boolean
  ) {
    val isOwnPlugin = pluginDescriptor.pluginId == own
    if (isOwnPlugin) {
      takeBack()
    }
  }
}
