package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.Identity
import com.intellij.openapi.extensions.PluginDescriptor
import java.lang.reflect.Field

private const val DESCRIPTOR_CLASS = "com.intellij.ide.plugins.IdeaPluginDescriptorImpl"

private fun fieldOf(
  plugin: PluginDescriptor,
  name: String
): Field {
  val type =
    generateSequence<Class<*>>(plugin.javaClass) { it.superclass }.firstOrNull { it.name == DESCRIPTOR_CLASS }
      ?: error("${plugin.javaClass.name} is not a $DESCRIPTOR_CLASS")
  return type.getDeclaredField(name).also { it.isAccessible = true }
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
