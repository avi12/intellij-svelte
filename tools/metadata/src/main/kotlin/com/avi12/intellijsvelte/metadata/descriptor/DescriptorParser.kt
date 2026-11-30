package com.avi12.intellijsvelte.metadata.descriptor

import com.avi12.intellijsvelte.metadata.model.Words
import org.w3c.dom.Element
import org.xml.sax.InputSource
import org.xml.sax.SAXException
import java.io.ByteArrayInputStream
import java.io.IOException
import java.io.StringReader
import javax.xml.parsers.DocumentBuilder
import javax.xml.parsers.DocumentBuilderFactory

/** Reads plugin descriptors: `plugin.xml`, the files it includes, and the descriptors of content modules. */
internal object DescriptorParser {
  private const val ROOT = "idea-plugin"
  private const val INCLUDE = "xi:include"
  private const val NO_EXTERNAL_DTD = "http://apache.org/xml/features/nonvalidating/load-external-dtd"
  private val AREAS =
    mapOf(
      "IDEA_PROJECT" to Words.AREA_PROJECT,
      "IDEA_MODULE" to Words.AREA_MODULE
    )
  private val LISTENER_AREAS =
    mapOf(
      "applicationListeners" to Words.AREA_APPLICATION,
      "projectListeners" to Words.AREA_PROJECT
    )

  /**
   * The descriptor in [bytes] and those of the content modules written inside it (`<content><module>` holding a
   * whole `<idea-plugin>` as text); empty when this is not a plugin descriptor.
   */
  fun parse(bytes: ByteArray): List<Descriptor> = parse(InputSource(ByteArrayInputStream(bytes)))

  private fun parse(source: InputSource): List<Descriptor> {
    val root =
      try {
        newBuilder().parse(source).documentElement
      } catch (_: SAXException) {
        null
      } catch (_: IOException) {
        null
      }
    val isForeign = root == null || root.tagName != ROOT
    if (isForeign) {
      return emptyList()
    }
    val embedded =
      root
        .children("content")
        .flatMap { it.children("module") }
        .map { it.textContent.trim() }
        .filter { it.isNotEmpty() }
        .flatMap { parse(InputSource(StringReader(it))) }
    return listOf(read(root)) + embedded
  }

  private fun newBuilder(): DocumentBuilder {
    val factory = DocumentBuilderFactory.newInstance()
    factory.setFeature(NO_EXTERNAL_DTD, false)
    factory.isExpandEntityReferences = false
    val builder = factory.newDocumentBuilder()
    // A malformed file is skipped, not reported on the console
    builder.setErrorHandler(null)
    return builder
  }

  private fun read(root: Element): Descriptor =
    Descriptor(
      pluginId =
        root
          .children("id")
          .firstOrNull()
          ?.textContent
          ?.trim()
          ?.ifEmpty { null },
      points = root.children("extensionPoints").flatMap { it.children("extensionPoint") }.map(::readPoint),
      uses = root.children("extensions").flatMap(::readUses),
      listeners =
        LISTENER_AREAS.flatMap { (tag, area) ->
          root
            .children(tag)
            .flatMap { it.children("listener") }
            .mapNotNull { listener ->
              listener.attribute("topic")?.let { ListenerUse(it, listener.attribute("class"), area) }
            }
        },
      includes = root.descendants(INCLUDE).mapNotNull { it.attribute("href") }
    )

  private fun readPoint(element: Element): DeclaredPoint =
    DeclaredPoint(
      name = element.attribute("name"),
      qualifiedName = element.attribute("qualifiedName"),
      interfaceName = element.attribute("interface"),
      beanClass = element.attribute("beanClass"),
      isDynamic = element.attribute("dynamic") == "true",
      area = AREAS[element.attribute("area")] ?: Words.AREA_APPLICATION,
      withClauses = element.children("with").mapNotNull(::readWith)
    )

  private fun readWith(element: Element): WithClause? {
    val implements = element.attribute("implements") ?: return null
    val attribute = element.attribute("attribute")
    val tag = element.attribute("tag")
    return when {
      attribute != null -> WithClause(attribute, Words.VIA_ATTRIBUTE, implements)
      tag != null -> WithClause(tag, Words.VIA_TAG, implements)
      else -> null
    }
  }

  private fun readUses(extensions: Element): List<ExtensionUse> {
    val namespace = extensions.attribute("defaultExtensionNs")
    return extensions.children().map { use ->
      ExtensionUse(
        point = namespace?.let { "$it.${use.tagName}" } ?: use.tagName,
        attributes = use.attributeMap(),
        tags = use.children().associate { it.tagName to it.textContent.trim() }
      )
    }
  }
}
