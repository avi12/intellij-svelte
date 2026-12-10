package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.onWithdraw
import com.avi12.intellijsvelte.dev.register.registrars.Services
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.ComponentManager
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.util.Disposer
import com.intellij.serviceContainer.ComponentManagerImpl

internal class InternalServices : Services {
  override fun register(
    manager: ComponentManager,
    serviceInterface: Class<*>,
    implementation: Class<*>,
    plugin: PluginDescriptor,
    parent: Disposable
  ) {
    val container = manager as? ComponentManagerImpl ?: error("this IDE registers no services while it runs")
    container.registerService(serviceInterface, implementation, plugin, false, null)
    onWithdraw(parent) {
      val made = manager.getServiceIfCreated(serviceInterface) as? Disposable
      container.unregisterService(serviceInterface)
      made?.let(Disposer::dispose)
    }
  }
}
