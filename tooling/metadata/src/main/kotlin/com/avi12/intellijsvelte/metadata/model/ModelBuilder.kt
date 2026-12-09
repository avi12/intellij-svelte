package com.avi12.intellijsvelte.metadata.model

import com.avi12.intellijsvelte.metadata.classes.ReachableTypes
import com.avi12.intellijsvelte.metadata.classes.collect.RootClasses
import com.avi12.intellijsvelte.metadata.classes.internalName
import com.avi12.intellijsvelte.metadata.classes.read.ClassFactsReader
import com.avi12.intellijsvelte.metadata.classes.read.TypeReader
import com.avi12.intellijsvelte.metadata.classes.topics.ListenerTopics
import com.avi12.intellijsvelte.metadata.classes.topics.TopicConstants
import com.avi12.intellijsvelte.metadata.classes.typeName
import com.avi12.intellijsvelte.metadata.descriptor.BeanAttributes
import com.avi12.intellijsvelte.metadata.descriptor.DeclaredPoint
import com.avi12.intellijsvelte.metadata.descriptor.DescriptorScan
import com.avi12.intellijsvelte.metadata.descriptor.ExtensionUse
import com.avi12.intellijsvelte.metadata.descriptor.OwnedDescriptors
import com.avi12.intellijsvelte.metadata.ide.IdeLayout
import com.avi12.intellijsvelte.metadata.ide.JarIndex
import java.nio.file.Path

/** Reads an IDE folder into a [Model]: descriptors first, then the class files they point at. */
internal object ModelBuilder {
  fun build(
    home: Path,
    depth: Int,
    rootClasses: List<String> = RootClasses.curated
  ): Model {
    val owners = IdeLayout.owners(home)
    val owned = owners.map(DescriptorScan::scan)
    return JarIndex(owners.flatMap { it.jars }).use { index ->
      val points = extensionPoints(owned, index)
      // A product's plugin.xml repeats what its module descriptors say, so the same registration is read twice
      val listeners =
        owned
          .flatMap { it.descriptors }
          .flatMap { it.listeners }
          .distinct()
      val topics = ListenerTopics.merge(listeners, TopicConstants.scan(index))
      val pointTypes =
        points.flatMap { point ->
          listOfNotNull(point.baseType, point.beanClass) + point.attributes.mapNotNull { it.implements }
        }
      val roots = pointTypes + topics.map { it.listenerInterface } + rootClasses
      val reached = ReachableTypes(index).collect(roots.distinct(), depth)
      Model(
        build = IdeLayout.buildNumber(home),
        depth = depth,
        extensionPoints = points,
        listenerTopics = topics,
        types = reached.map(TypeReader::read).sortedBy { it.name },
        classes = ClassFactsReader(index).collect(reached)
      )
    }
  }

  /** The public classes of some jars, with no extension points: what a plugin's own libraries are typed from. */
  fun ofJars(jars: List<Path>): Model =
    JarIndex(jars).use { index ->
      val read =
        index
          .classNamesByJar()
          .flatten()
          .filterNot { it.startsWith("META-INF/") || it.endsWith("-info") }
          .mapNotNull(index::read)
          .filter { it.isPublic }
      Model(
        build = "java",
        depth = 0,
        extensionPoints = emptyList(),
        listenerTopics = emptyList(),
        types = read.map(TypeReader::read).sortedBy { it.name },
        classes = ClassFactsReader(index).collect(read)
      )
    }

  private fun extensionPoints(
    owned: List<OwnedDescriptors>,
    index: JarIndex
  ): List<ExtensionPoint> {
    val uses =
      owned
        .flatMap { it.descriptors }
        .flatMap { it.uses }
        .distinct()
        .groupBy { it.point }
    val attributes = BeanAttributes(index)
    return owned
      .flatMap { owner -> owner.descriptors.flatMap { it.points }.map { owner.pluginId to it } }
      .mapNotNull { (pluginId, point) -> qualifiedName(pluginId, point)?.let { Triple(it, pluginId, point) } }
      .distinctBy { it.first }
      .map { (name, pluginId, point) ->
        extensionPoint(name, pluginId, point, PointContext(index, attributes, uses[name].orEmpty()))
      }.sortedBy { it.name }
  }

  private fun qualifiedName(
    pluginId: String,
    point: DeclaredPoint
  ): String? = point.qualifiedName ?: point.name?.let { "$pluginId.$it" }

  private class PointContext(
    val index: JarIndex,
    val attributes: BeanAttributes,
    val uses: List<ExtensionUse>
  )

  private fun extensionPoint(
    name: String,
    pluginId: String,
    point: DeclaredPoint,
    context: PointContext
  ): ExtensionPoint {
    val typeName = point.beanClass ?: point.interfaceName
    val raw = typeName?.let { context.index.read(internalName(it)) }
    val isBean = point.beanClass != null
    return ExtensionPoint(
      name = name,
      area = point.area,
      isDynamic = point.isDynamic,
      declaringPlugin = pluginId,
      kind =
        when {
          isBean -> Words.KIND_BEAN
          raw == null -> Words.KIND_UNKNOWN
          else -> TypeReader.kindOf(raw)
        },
      beanClass = point.beanClass,
      baseType = point.interfaceName.takeIf { !isBean },
      attributes = point.beanClass?.let { context.attributes.of(it, point, context.uses) }.orEmpty(),
      apiStatus = raw?.let(TypeReader::apiStatus).orEmpty(),
      uses = context.uses.size
    )
  }
}
