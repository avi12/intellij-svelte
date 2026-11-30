package com.avi12.intellijsvelte.dev.resources

import com.avi12.intellijsvelte.dev.pluginLoader
import com.intellij.openapi.extensions.PluginDescriptor
import java.net.URL
import java.nio.file.Files
import java.nio.file.Path

/** Points whose beans read a resource of the plugin by path, through the class loader of the plugin they name. */
internal val RESOURCE_POINTS: Set<String> = setOf("com.intellij.themeProvider", "com.intellij.bundledColorScheme")

/**
 * The plugin's class loader, reading resources from the host project on disk first: the jar the IDE opened holds them
 * as they were at start, so a theme added or edited since is only found here.
 */
private class DevResourceLoader(
  parent: ClassLoader,
  private val folder: Path
) : ClassLoader(parent) {
  override fun getResource(name: String): URL? {
    val file = folder.resolve(name.removePrefix("/"))
    val isOnDisk = Files.isRegularFile(file)
    if (isOnDisk) {
      return file.toUri().toURL()
    }
    return super.getResource(name)
  }
}

/**
 * The plugin's descriptor as a bean that reads a resource (one of [RESOURCE_POINTS], or one whose element names a
 * resource file) should see it in a development run: the same plugin, whose resources come from disk. A new loader per
 * registration also leaves behind what was cached for the last one, such as a resource bundle. The platform reads such a resource only through the descriptor the bean was registered
 * with, and offers no other way to point it at a file added while the IDE runs.
 */
internal fun withResourcesFromDisk(
  plugin: PluginDescriptor,
  folder: Path
): PluginDescriptor {
  val loader = DevResourceLoader(plugin.pluginClassLoader ?: pluginLoader, folder)
  return object : PluginDescriptor by plugin {
    override fun getPluginClassLoader(): ClassLoader = loader

    @Deprecated("PluginDescriptor still declares it, and the theme provider reads a theme through it")
    override fun getClassLoader(): ClassLoader = loader
  }
}
