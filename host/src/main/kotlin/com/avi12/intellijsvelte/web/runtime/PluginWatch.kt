package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.web.RuntimeMessage
import com.avi12.intellijsvelte.wire.web.runtime.PluginChangeName
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.ide.plugins.DynamicPluginListener
import com.intellij.ide.plugins.IdeaPluginDescriptor
import com.intellij.ide.plugins.PluginStateListener
import com.intellij.ide.plugins.PluginStateManager
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.extensions.PluginId
import com.intellij.openapi.util.Disposer
import java.util.concurrent.ConcurrentHashMap

/**
 * Tells the app what happens to the IDE's plugins while one of `management`'s events has a listener. An install or
 * uninstall also loads or unloads the plugin: those count once, as installed or uninstalled, not as enabled or disabled.
 */
internal class PluginWatch(
  private val context: IdeContext
) {
  private var life: Disposable? = null
  private val installing = ConcurrentHashMap.newKeySet<PluginId>()

  @Synchronized
  fun start() {
    val isWatching = life != null
    if (isWatching) {
      return
    }
    val watching = Disposer.newDisposable("intellij-svelte plugin watch")
    Disposer.register(context.parent, watching)
    life = watching
    val states =
      object : PluginStateListener {
        override fun install(descriptor: IdeaPluginDescriptor) {
          installing.add(descriptor.pluginId)
          report(PluginChangeName.INSTALLED, descriptor)
        }

        override fun uninstall(descriptor: IdeaPluginDescriptor) {
          installing.add(descriptor.pluginId)
          report(PluginChangeName.UNINSTALLED, descriptor)
        }
      }
    PluginStateManager.addStateListener(states)
    Disposer.register(watching) { PluginStateManager.removeStateListener(states) }
    ApplicationManager.getApplication().messageBus.connect(watching).subscribe(
      DynamicPluginListener.TOPIC,
      object : DynamicPluginListener {
        override fun pluginLoaded(pluginDescriptor: IdeaPluginDescriptor) {
          reportUnlessInstalling(PluginChangeName.ENABLED, pluginDescriptor)
        }

        override fun pluginUnloaded(
          pluginDescriptor: IdeaPluginDescriptor,
          isUpdate: Boolean
        ) {
          if (!isUpdate) {
            reportUnlessInstalling(PluginChangeName.DISABLED, pluginDescriptor)
          }
        }
      }
    )
  }

  @Synchronized
  fun stop() {
    life?.let(Disposer::dispose)
    life = null
    installing.clear()
  }

  private fun reportUnlessInstalling(
    change: PluginChangeName,
    descriptor: IdeaPluginDescriptor
  ) {
    val wasInstalling = installing.remove(descriptor.pluginId)
    if (!wasInstalling) {
      report(change, descriptor)
    }
  }

  private fun report(
    change: PluginChangeName,
    descriptor: IdeaPluginDescriptor
  ) {
    val data =
      jsonObject(
        RuntimeField.CHANGE to change.wireName.toJson(),
        RuntimeField.PLUGIN to pluginJson(descriptor)
      )
    context.send(RuntimeMessage.PLUGIN_CHANGED, data)
  }
}
