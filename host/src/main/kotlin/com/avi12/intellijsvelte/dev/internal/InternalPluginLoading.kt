package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.PluginLoading
import com.avi12.intellijsvelte.dev.linkedParents
import com.intellij.ide.impl.ProjectUtil
import com.intellij.ide.plugins.ContentModuleDescriptor
import com.intellij.ide.plugins.DynamicPlugins
import com.intellij.ide.plugins.IdeaPluginDescriptorImpl
import com.intellij.ide.plugins.PluginManagerCore
import com.intellij.ide.plugins.PluginModuleDescriptor
import com.intellij.ide.plugins.PluginXmlPathResolver
import com.intellij.ide.plugins.cl.PluginClassLoader
import com.intellij.ide.plugins.loadDescriptor
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.extensions.PluginId
import java.nio.file.Path

/** The field of the platform's class loader that lists whose classes it sees. */
private const val PARENTS_FIELD = "parents"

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

  override fun link(ids: List<PluginId>) {
    val own = javaClass.classLoader as? PluginClassLoader ?: return
    val field = PluginClassLoader::class.java.getDeclaredField(PARENTS_FIELD).apply { isAccessible = true }
    val parents = (field.get(own) as Array<*>).filterIsInstance<PluginModuleDescriptor>()
    // An id may name a content module of another plugin (an alias such as com.intellij.modules.coverage)
    val named =
      ids
        .filter { it != own.pluginId }
        .mapNotNull { PluginManagerCore.getPlugin(it) as? PluginModuleDescriptor }
    // The content modules the descriptor names stay parents, and come back to a loader an older link took them from
    val declared =
      (own.pluginDescriptor as? IdeaPluginDescriptorImpl)
        ?.moduleDependencies
        ?.modules
        .orEmpty()
        .mapNotNull { PluginManagerCore.getPluginSet().findEnabledModule(it) }
    val wanted = declared + named
    val linked = linkedParents(parents, wanted, ::moduleKeyOf) ?: return
    field.set(own, linked.toTypedArray())
    own.clearParentListCache()
  }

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

/** A module of a plugin: the plugin, and the content module when it is one. */
private fun moduleKeyOf(module: PluginModuleDescriptor) =
  module.pluginId to (module as? ContentModuleDescriptor)?.moduleId
