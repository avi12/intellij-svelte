package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.PluginLoading
import com.intellij.ide.impl.ProjectUtil
import com.intellij.ide.plugins.DynamicPlugins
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
    // By descriptor, not id: a plugin that was unloaded and loaded again has a new one, with a new loader
    val added =
      ids
        .filter { it != own.pluginId }
        .mapNotNull { PluginManagerCore.getPlugin(it) as? PluginModuleDescriptor }
        .filter { wanted -> parents.none { it === wanted } }
    val isNew = added.isNotEmpty()
    if (isNew) {
      val kept = parents.filter { parent -> added.none { it.pluginId == parent.pluginId } }
      field.set(own, (kept + added).toTypedArray())
      own.clearParentListCache()
    }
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
