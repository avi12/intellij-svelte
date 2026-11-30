package com.avi12.intellijsvelte.metadata.descriptor

import com.avi12.intellijsvelte.metadata.ide.IdeLayout
import com.avi12.intellijsvelte.metadata.ide.JarOwner
import java.nio.file.Path
import java.util.zip.ZipFile

/** The descriptors of one owner, and the plugin id its unqualified extension point names are declared under. */
internal data class OwnedDescriptors(
  val pluginId: String,
  val descriptors: List<Descriptor>
)

/**
 * Finds every descriptor in an owner's jars: each XML file at a jar's root or in `META-INF` whose root is
 * `<idea-plugin>` (plugin descriptors and content-module descriptors), and whatever those include from elsewhere.
 */
internal object DescriptorScan {
  private const val XML_SUFFIX = ".xml"
  private const val META_INF = "META-INF/"
  private const val PLUGIN_XML = "META-INF/plugin.xml"

  private class XmlFile(
    val path: String,
    val bytes: ByteArray
  )

  fun scan(owner: JarOwner): OwnedDescriptors {
    val files = owner.jars.flatMap(::xmlFiles)
    val byPath = files.groupBy { it.path }.mapValues { it.value.first() }
    val parsed = mutableListOf<Pair<String, List<Descriptor>>>()
    val seenIncludes = mutableSetOf<String>()
    val pending = ArrayDeque(files.filter { isDescriptorPlace(it.path) })
    while (pending.isNotEmpty()) {
      val file = pending.removeFirst()
      val descriptors = DescriptorParser.parse(file.bytes)
      parsed += file.path to descriptors
      descriptors
        .flatMap { it.includes }
        .mapNotNull { resolveInclude(file.path, it, byPath) }
        .filter { !isDescriptorPlace(it.path) && seenIncludes.add(it.path) }
        .forEach(pending::addLast)
    }
    val declaredId = parsed.filter { it.first == PLUGIN_XML }.firstNotNullOfOrNull { it.second.firstOrNull()?.pluginId }
    val pluginId = owner.pluginFolder?.let { declaredId ?: it } ?: IdeLayout.PLATFORM_PLUGIN
    return OwnedDescriptors(pluginId, parsed.flatMap { it.second })
  }

  private fun xmlFiles(jar: Path): List<XmlFile> =
    ZipFile(jar.toFile()).use { file ->
      file
        .entries()
        .asSequence()
        .filter { !it.isDirectory && it.name.endsWith(XML_SUFFIX) }
        .map { entry -> XmlFile(entry.name, file.getInputStream(entry).use { it.readBytes() }) }
        .toList()
    }

  private fun isDescriptorPlace(path: String): Boolean = '/' !in path.removePrefix(META_INF)

  /** An include is absolute (`/META-INF/x.xml`), beside the including file, or in `META-INF`. */
  private fun resolveInclude(
    from: String,
    href: String,
    byPath: Map<String, XmlFile>
  ): XmlFile? {
    val folder = from.substringBeforeLast('/', "")
    val candidates =
      when {
        href.startsWith("/") -> listOf(href.removePrefix("/"))
        folder.isEmpty() -> listOf(href, META_INF + href)
        else -> listOf("$folder/$href", META_INF + href)
      }
    return candidates.firstNotNullOfOrNull(byPath::get)
  }
}
