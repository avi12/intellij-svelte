package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.Identity
import com.avi12.intellijsvelte.dev.register.declaredFieldOf
import com.intellij.openapi.extensions.PluginDescriptor
import java.lang.reflect.Field

private fun fieldOf(
  plugin: PluginDescriptor,
  name: String
): Field {
  val field = declaredFieldOf(plugin.javaClass, name) ?: error("${plugin.javaClass.name} has no field $name")
  return field.also { it.isAccessible = true }
}

/**
 * Compiled only into a development run: the descriptor the IDE keeps for the plugin holds its name and version in
 * final fields, which its Settings and About read on each call, so writing them shows the edit without a restart.
 */
internal class InternalIdentity : Identity {
  override fun show(
    plugin: PluginDescriptor,
    name: String?,
    version: String?
  ) {
    name?.let { fieldOf(plugin, "name").set(plugin, it) }
    version?.let { fieldOf(plugin, "version").set(plugin, it) }
  }
}
