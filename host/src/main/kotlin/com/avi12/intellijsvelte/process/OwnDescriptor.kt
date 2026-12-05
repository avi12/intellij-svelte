package com.avi12.intellijsvelte.process

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.extensions.ExtensionPointListener
import com.intellij.openapi.extensions.PluginDescriptor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.job

/** Every plugin declares one, for the dev opener at least. */
private const val STARTUP_POINT = "com.intellij.postStartupActivity"

/**
 * The descriptor of the plugin these classes belong to. The platform's lookups of a plugin are internal API; a
 * listener of a point is told the plugin of each extension.
 */
internal fun ownPluginDescriptor(scope: CoroutineScope): PluginDescriptor? {
  val point =
    ApplicationManager.getApplication().extensionArea.getExtensionPointIfRegistered<Any>(STARTUP_POINT) ?: return null
  val loader = HostService::class.java.classLoader
  var found: PluginDescriptor? = null
  val probe = Job(scope.coroutineContext.job)
  point.addExtensionPointListener(
    CoroutineScope(scope.coroutineContext + probe),
    true,
    object : ExtensionPointListener<Any> {
      override fun extensionAdded(
        extension: Any,
        pluginDescriptor: PluginDescriptor
      ) {
        val isOwnExtension = extension.javaClass.classLoader === loader
        if (isOwnExtension) {
          found = pluginDescriptor
        }
      }
    }
  )
  probe.cancel(null)
  return found
}
