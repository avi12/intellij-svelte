package com.avi12.intellijsvelte.process

import java.io.File

/** Where to look for Node, most specific first: the system property, the environment variable, then the PATH. */
internal data class NodeLookup(
  val property: String?,
  val environment: String?,
  val searchPath: String?,
  val isWindows: Boolean
)

internal object NodeLocator {
  const val PROPERTY = "intellij.svelte.node"
  const val ENVIRONMENT = "INTELLIJ_SVELTE_NODE"
  private const val SEARCH_PATH = "PATH"
  private const val WINDOWS_PREFIX = "windows"
  private val WINDOWS_NAMES = listOf("node.exe", "node.cmd")
  private val OTHER_NAMES = listOf("node")

  fun systemLookup(): NodeLookup =
    NodeLookup(
      property = System.getProperty(PROPERTY),
      environment = System.getenv(ENVIRONMENT),
      searchPath = System.getenv(SEARCH_PATH),
      isWindows = System.getProperty("os.name").lowercase().startsWith(WINDOWS_PREFIX)
    )

  fun locate(lookup: NodeLookup): String? {
    val configured = listOf(lookup.property, lookup.environment).firstOrNull { !it.isNullOrBlank() }
    val isConfigured = configured != null
    if (isConfigured) {
      return configured
    }
    val names =
      if (lookup.isWindows) {
        WINDOWS_NAMES
      } else {
        OTHER_NAMES
      }
    val directories =
      lookup.searchPath
        .orEmpty()
        .split(File.pathSeparator)
        .filter { it.isNotBlank() }
    return directories
      .flatMap { directory -> names.map { File(directory, it) } }
      .firstOrNull { it.isFile }
      ?.path
  }
}
