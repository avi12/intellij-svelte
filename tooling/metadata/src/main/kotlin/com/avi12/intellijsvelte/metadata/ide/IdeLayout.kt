package com.avi12.intellijsvelte.metadata.ide

import java.nio.file.Files
import java.nio.file.Path
import kotlin.io.path.extension
import kotlin.io.path.isDirectory
import kotlin.io.path.isRegularFile
import kotlin.io.path.listDirectoryEntries
import kotlin.io.path.name
import kotlin.io.path.readText

/** The jars of one owner of descriptors: the platform (`lib`), or one bundled plugin (`plugins/<folder>/lib`). */
internal data class JarOwner(
  val pluginFolder: String?,
  val jars: List<Path>
)

internal object IdeLayout {
  /** The id extension points of the platform's own jars are declared under. */
  const val PLATFORM_PLUGIN = "com.intellij"
  private const val BUILD_FILE = "build.txt"
  private const val LIBRARIES = "lib"
  private const val PLUGINS = "plugins"
  private const val JAR = "jar"

  fun buildNumber(home: Path): String = home.resolve(BUILD_FILE).readText().trim()

  /** The platform first, then the plugins by folder name; jars sorted, so the same IDE always reads the same way. */
  fun owners(home: Path): List<JarOwner> {
    val platform = JarOwner(null, jarsDirectlyIn(home.resolve(LIBRARIES)))
    val pluginsFolder = home.resolve(PLUGINS)
    val plugins =
      if (pluginsFolder.isDirectory()) {
        pluginsFolder
          .listDirectoryEntries()
          .filter { it.isDirectory() }
          .sortedBy { it.name }
          .map { JarOwner(it.name, jarsBelow(it.resolve(LIBRARIES))) }
      } else {
        emptyList()
      }
    return listOf(platform) + plugins
  }

  private fun jarsDirectlyIn(folder: Path): List<Path> =
    if (folder.isDirectory()) {
      folder.listDirectoryEntries().filter(::isJar).sorted()
    } else {
      emptyList()
    }

  private fun jarsBelow(folder: Path): List<Path> =
    if (folder.isDirectory()) {
      Files.walk(folder).use { paths -> paths.filter(::isJar).sorted().toList() }
    } else {
      emptyList()
    }

  private fun isJar(path: Path): Boolean = path.isRegularFile() && path.extension == JAR
}
