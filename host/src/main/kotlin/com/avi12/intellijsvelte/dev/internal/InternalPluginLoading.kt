package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.PluginLoading
import com.intellij.ide.impl.ProjectUtil
import com.intellij.ide.plugins.DynamicPlugins
import com.intellij.ide.plugins.PluginManagerCore
import com.intellij.ide.plugins.PluginXmlPathResolver
import com.intellij.ide.plugins.loadDescriptor
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import java.nio.file.Path

private const val HOST_CLASS = "com/avi12/intellijsvelte/process/HostService.class"

/** Compiled only into a development run: what the IDE's own plugin installer does, for a folder where it stands. */
internal class InternalPluginLoading : PluginLoading {
  override fun load(
    folder: Path,
    project: Path?,
    answer: (failure: String?) -> Unit
  ) {
    ApplicationManager.getApplication().invokeLater({
      val failure = runCatching { loadFrom(folder) }.getOrElse { it.toString() }
      answer(failure)
      val isLoaded = failure == null
      if (isLoaded) {
        project?.let { ProjectUtil.openOrImport(it, null, true) }
      }
    }, ModalityState.nonModal())
  }

  private fun loadFrom(folder: Path): String? {
    val descriptor =
      loadDescriptor(folder, false, PluginXmlPathResolver.DEFAULT_PATH_RESOLVER) ?: return "$folder holds no plugin"
    val isAlreadyLoaded = PluginManagerCore.isLoaded(descriptor.pluginId)
    if (isAlreadyLoaded) {
      return null
    }
    // The platform keys a service by its class name, so a second plugin built on this host gets the first one's
    // services and fails with a ClassCastException: refuse it rather than load it broken
    val neighbour =
      PluginManagerCore.loadedPlugins.firstOrNull { loaded ->
        loaded.pluginClassLoader?.getResource(HOST_CLASS) != null
      }
    val isHostTaken = neighbour != null
    if (isHostTaken) {
      return "it cannot load beside ${neighbour?.name}: two intellij-svelte plugins cannot share one IDE yet. " +
        "Close the test IDE, then run `dev --sandbox` for this plugin"
    }
    val isTaken = DynamicPlugins.loadPlugin(descriptor)
    return "it cannot be loaded live: the test IDE's idea.log names the reason".takeUnless { isTaken }
  }
}
