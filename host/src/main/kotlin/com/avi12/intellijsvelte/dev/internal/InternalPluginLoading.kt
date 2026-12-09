package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.PluginLoading
import com.intellij.ide.impl.ProjectUtil
import com.intellij.ide.plugins.DynamicPlugins
import com.intellij.ide.plugins.PluginManagerCore
import com.intellij.ide.plugins.PluginXmlPathResolver
import com.intellij.ide.plugins.loadDescriptor
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.extensions.PluginId
import java.nio.file.Path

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

  override fun loadNow(folder: Path): String? = runCatching { loadFrom(folder) }.getOrElse { it.toString() }

  override fun loaderOf(id: PluginId): ClassLoader? = PluginManagerCore.getPlugin(id)?.pluginClassLoader

  private fun loadFrom(folder: Path): String? {
    val descriptor =
      loadDescriptor(folder, false, PluginXmlPathResolver.DEFAULT_PATH_RESOLVER) ?: return "$folder holds no plugin"
    val isAlreadyLoaded = PluginManagerCore.isLoaded(descriptor.pluginId)
    if (isAlreadyLoaded) {
      return null
    }
    val isTaken = DynamicPlugins.loadPlugin(descriptor)
    return "it cannot be loaded live: the test IDE's idea.log names the reason".takeUnless { isTaken }
  }
}
