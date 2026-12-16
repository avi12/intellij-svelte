package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.process.ownPluginDescriptor
import com.intellij.ide.BrowserUtil
import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.ide.plugins.PluginStateListener
import com.intellij.ide.plugins.PluginStateManager
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer

/**
 * `runtime.setUninstallURL`: opens the page when the user uninstalls this plugin. The IDE says so as the user clicks
 * Uninstall, while the plugin still runs, also when removing it needs a restart.
 */
internal class UninstallPage(
  private val context: IdeContext
) {
  @Volatile private var url: String? = null
  private var life: Disposable? = null

  @Synchronized
  fun set(address: String?) {
    url = address
    val hasNothingToStart = address == null || life != null
    if (hasNothingToStart) {
      return
    }
    val ownId = ownPluginDescriptor(context.scope)?.pluginId ?: return
    val listening = Disposer.newDisposable("intellij-svelte uninstall page")
    Disposer.register(context.parent, listening)
    life = listening
    val listener =
      object : PluginStateListener {
        override fun install(descriptor: IdeaPluginDescriptor) = Unit

        override fun uninstall(descriptor: IdeaPluginDescriptor) {
          val isOwn = descriptor.pluginId == ownId
          val page = url ?: return
          if (isOwn) {
            BrowserUtil.browse(page)
          }
        }
      }
    PluginStateManager.addStateListener(listener)
    Disposer.register(listening) { PluginStateManager.removeStateListener(listener) }
  }
}
