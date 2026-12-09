package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.bridge.resolve.USER_CLASSPATH_PROPERTY
import com.avi12.intellijsvelte.bridge.resolve.UserClassPath
import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.dev.pluginLoading
import com.intellij.ide.plugins.PluginManagerCore
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.extensions.PluginId
import java.lang.invoke.MethodHandles
import java.lang.reflect.Proxy
import java.nio.file.Files
import java.nio.file.Path

// The plugin's own Java code in a development run: one loader for the bridge and the contributions, so both see the
// same objects, replaced whole when the code changes

/** Beside the class path: each plugin the code depends on, with the folder to load it from (`host/build.gradle.kts`). */
private const val PLUGINS_FILE = "plugins.txt"

private val classPathFile by lazy { DevProperties.valueOf(USER_CLASSPATH_PROPERTY)?.let(Path::of) }

private fun dependencyPlugins(): List<Pair<PluginId, String>> {
  val file = classPathFile?.resolveSibling(PLUGINS_FILE)?.takeIf(Files::exists) ?: return emptyList()
  return Files.readAllLines(file).filter { it.isNotBlank() }.map { line ->
    PluginId.getId(line.substringBefore('\t')) to line.substringAfter('\t', "")
  }
}

private fun dependencyLoaders(): List<ClassLoader> =
  dependencyPlugins().mapNotNull { (id, _) -> pluginLoading.loaderOf(id) }

internal val userClasses: UserClassPath by lazy {
  val isDevelopment = classPathFile != null
  UserClassPath(UserClassPath::class.java.classLoader, classPathFile, ::dependencyLoaders.takeIf { isDevelopment })
}

/** The loader of the classes the contribution names. */
internal val Contribution.loader: ClassLoader
  get() {
    val isOfPlugin = userStamp == null
    return when {
      isOfPlugin -> pluginLoader
      else -> userClasses.loader()
    }
  }

/** The plugin as the platform must see it to make the contribution's classes: with the loader that has them. */
internal fun Contribution.descriptorOf(plugin: PluginDescriptor): PluginDescriptor {
  val isOfPlugin = userStamp == null
  if (isOfPlugin) {
    return plugin
  }
  val classes = loader
  return Proxy.newProxyInstance(
    PluginDescriptor::class.java.classLoader,
    arrayOf(PluginDescriptor::class.java)
  ) { proxy, method, arguments ->
    when (method.name) {
      "getPluginClassLoader", "getClassLoader" -> {
        classes
      }

      "equals" -> {
        proxy === arguments?.firstOrNull()
      }

      "hashCode" -> {
        System.identityHashCode(proxy)
      }

      else -> {
        MethodHandles.publicLookup().unreflect(method).invokeWithArguments(listOf(plugin) + arguments.orEmpty())
      }
    }
  } as PluginDescriptor
}

/**
 * Loads each plugin the code depends on that the running IDE does not have loaded yet. On the UI thread.
 *
 * @return What could not be loaded, and why.
 */
internal fun loadDependencyPlugins(): List<String> =
  dependencyPlugins().mapNotNull { (id, folder) ->
    val isLoadable = folder.isNotEmpty() && !PluginManagerCore.isLoaded(id)
    if (!isLoadable) {
      return@mapNotNull null
    }
    pluginLoading.loadNow(Path.of(folder))?.let { "the plugin ${id.idString}: $it" }
  }
