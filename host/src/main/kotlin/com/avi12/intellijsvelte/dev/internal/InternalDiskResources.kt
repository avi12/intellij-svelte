package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.dev.resources.DiskResources
import com.intellij.DynamicBundle
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.util.lang.ClassPath
import com.intellij.util.lang.UrlClassLoader
import java.nio.file.Files
import java.nio.file.Path
import java.util.ResourceBundle
import java.util.jar.JarEntry
import java.util.jar.JarOutputStream
import kotlin.io.path.ExperimentalPathApi
import kotlin.io.path.PathWalkOption
import kotlin.io.path.invariantSeparatorsPathString
import kotlin.io.path.isDirectory
import kotlin.io.path.name
import kotlin.io.path.walk

private const val OVERLAY_PREFIX = "intellij-svelte-resources-"
private const val SETTINGS = "com.intellij.ide.fileTemplates.impl.FileTemplateSettings"
private const val APPLICATION_SETTINGS = "com.intellij.ide.fileTemplates.impl.ExportableFileTemplateSettings"

/**
 * Compiled only into a development run: it changes where the plugin's class loader looks. The folder is read as a jar
 * packed anew after each edit, since a folder on the class path lists its files with the system's separators, which the
 * IDE's listings do not read on Windows.
 */
internal class InternalDiskResources : DiskResources {
  override fun refresh(
    folder: Path,
    projects: List<Project>
  ) {
    val path = (pluginLoader as? UrlClassLoader)?.classPath ?: error("The plugin's class loader holds no class path")
    reset(path, pack(folder))
    // Bundles are cached per class loader, so an edited one would otherwise be read as it was
    ResourceBundle.clearCache(pluginLoader)
    DynamicBundle.clearCache()
    reloadFileTemplates(projects)
  }

  private fun reset(
    path: ClassPath,
    overlay: Path
  ) {
    val others = path.files.filterNot { it.name.startsWith(OVERLAY_PREFIX) }
    path.reset(listOf(overlay) + others)
  }

  // A new file each time: the IDE keeps the last one mapped
  @OptIn(ExperimentalPathApi::class)
  private fun pack(folder: Path): Path {
    val jar = Files.createTempFile(OVERLAY_PREFIX, ".jar")
    jar.toFile().deleteOnExit()
    JarOutputStream(Files.newOutputStream(jar)).use { output ->
      // Folders have entries of their own, as in a built jar: the IDE finds a folder to list by its entry
      for (file in folder.walk(PathWalkOption.INCLUDE_DIRECTORIES).filter { it != folder }) {
        val name = folder.relativize(file).invariantSeparatorsPathString
        if (file.isDirectory()) {
          output.putNextEntry(JarEntry("$name/"))
        } else {
          output.putNextEntry(JarEntry(name))
          Files.copy(file, output)
        }
        output.closeEntry()
      }
    }
    return jar
  }

  /** The file templates are listed once per settings service, and nothing public has the IDE list them again. */
  private fun reloadFileTemplates(projects: List<Project>) {
    val settings = Class.forName(SETTINGS)
    val reload = settings.getDeclaredMethod("reloadTemplates")
    reload.isAccessible = true
    val services =
      (projects + ProjectManager.getInstance().defaultProject).map { it.getServiceIfCreated(settings) } +
        ApplicationManager.getApplication().getServiceIfCreated(Class.forName(APPLICATION_SETTINGS))
    services.filterNotNull().forEach { reload.invoke(it) }
  }
}
