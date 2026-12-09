package com.avi12.intellijsvelte.metadata.ide

import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.classes.collect.readRawClass
import com.avi12.intellijsvelte.metadata.classes.internalName
import java.nio.file.Path
import java.util.concurrent.ConcurrentHashMap
import java.util.zip.ZipFile

private const val CLASS_SUFFIX = ".class"

/** Every class of a set of jars by JVM internal name, read on demand; the first jar that has a class wins. */
internal class JarIndex(
  jars: List<Path>
) : AutoCloseable {
  private val files = jars.map { ZipFile(it.toFile()) }
  private val owners: Map<String, ZipFile> = indexClasses()
  private val read = ConcurrentHashMap<String, RawClass>()

  val classCount: Int get() = owners.size

  private fun indexClasses(): Map<String, ZipFile> {
    val found = HashMap<String, ZipFile>()
    for (file in files) {
      for (entry in file.entries()) {
        if (entry.name.endsWith(CLASS_SUFFIX)) {
          found.putIfAbsent(entry.name.removeSuffix(CLASS_SUFFIX), file)
        }
      }
    }
    return found
  }

  operator fun contains(internalName: String): Boolean = internalName in owners

  fun bytes(internalName: String): ByteArray? {
    val file = owners[internalName] ?: return null
    return file.getInputStream(file.getEntry(internalName + CLASS_SUFFIX)).use { it.readBytes() }
  }

  fun read(internalName: String): RawClass? =
    read[internalName] ?: bytes(internalName)?.let(::readRawClass)?.also { read[internalName] = it }

  /** The internal names of the classes each jar owns, a jar at a time, so a scan of everything can run in parallel. */
  fun classNamesByJar(): Collection<List<String>> =
    owners.entries
      .groupBy({ it.value }, { it.key })
      .values

  override fun close() {
    files.forEach(ZipFile::close)
  }
}
