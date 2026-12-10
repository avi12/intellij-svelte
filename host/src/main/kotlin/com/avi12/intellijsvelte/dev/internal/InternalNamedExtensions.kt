package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.onWithdraw
import com.avi12.intellijsvelte.dev.register.registrars.NamedExtension
import com.avi12.intellijsvelte.dev.register.registrars.NamedExtensions
import com.intellij.openapi.Disposable
import com.intellij.openapi.extensions.ExtensionDescriptor
import com.intellij.openapi.extensions.ExtensionPoint
import com.intellij.openapi.extensions.LoadingOrder
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.extensions.impl.ExtensionPointDeferredListenersNotification
import com.intellij.openapi.extensions.impl.ExtensionPointImpl

/** Compiled only into a development run: it calls what the platform calls as it loads a plugin. */
internal class InternalNamedExtensions : NamedExtensions {
  override fun register(
    point: ExtensionPoint<Any>,
    extension: NamedExtension,
    plugin: PluginDescriptor,
    parent: Disposable
  ): Any? {
    val impl = point as ExtensionPointImpl<Any>
    val order = extension.order?.let(LoadingOrder::readOrder) ?: LoadingOrder.ANY
    val descriptor = ExtensionDescriptor(extension.implementation, null, extension.id, order, null, false)
    // With no list to put them in, the platform tells none of the point's listeners: the status bar then never learns
    // of the widget
    val listeners = mutableListOf<ExtensionPointDeferredListenersNotification>()
    impl.registerExtensions(listOf(descriptor), plugin, listeners)
    for (listener in listeners) {
      listener.notify.run()
    }
    // The predicate keeps what it answers true for
    onWithdraw(parent) {
      impl.unregisterExtensions(
        { _, adapter -> !isOurs(adapter.orderId, adapter.pluginDescriptor, extension, plugin) },
        false
      )
    }
    return impl.sortedAdapters
      .firstOrNull { isOurs(it.orderId, it.pluginDescriptor, extension, plugin) }
      ?.createInstance(
        com.intellij.openapi.application.ApplicationManager
          .getApplication()
      )
  }

  private fun isOurs(
    id: String?,
    owner: PluginDescriptor,
    extension: NamedExtension,
    plugin: PluginDescriptor
  ): Boolean = id == extension.id && owner.pluginId == plugin.pluginId
}
