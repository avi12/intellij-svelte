package com.avi12.intellijsvelte.bridge.resolve

import java.io.IOException
import java.net.URLClassLoader
import java.nio.file.Files
import java.nio.file.Path

internal const val USER_CLASSPATH_PROPERTY = "intellij.svelte.java"

/**
 * Where the plugin's own Java code and libraries load from. A built plugin ships their jars in its `lib`, so [base]
 * has them. A development run keeps them out of it and lists them in [manifest]: each new list gets a class loader of
 * its own under [base], so a library or a source can change in any way while the plugin stays loaded. Objects made
 * before keep their old classes.
 */
internal class UserClassPath(
  private val base: ClassLoader,
  private val manifest: Path?
) {
  private var listed = emptyList<String>()
  private var current = base

  @Synchronized
  fun loader(): ClassLoader {
    val file = manifest ?: return base
    val found = read(file)
    val isChanged = found != listed
    if (isChanged) {
      listed = found
      current = loaderOf(found)
    }
    return current
  }

  private fun read(file: Path): List<String> {
    if (!Files.exists(file)) {
      return emptyList()
    }
    // Being rewritten right now: what loads stays until the next call
    return try {
      Files.readAllLines(file).filter { it.isNotBlank() }
    } catch (_: IOException) {
      listed
    }
  }

  private fun loaderOf(jars: List<String>): ClassLoader {
    if (jars.isEmpty()) {
      return base
    }
    return URLClassLoader(jars.map { Path.of(it).toUri().toURL() }.toTypedArray(), base)
  }
}
