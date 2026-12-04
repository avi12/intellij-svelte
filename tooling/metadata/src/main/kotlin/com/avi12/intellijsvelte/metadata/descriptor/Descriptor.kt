package com.avi12.intellijsvelte.metadata.descriptor

/** What one plugin descriptor says that the model keeps. */
internal data class Descriptor(
  val pluginId: String?,
  val points: List<DeclaredPoint>,
  val uses: List<ExtensionUse>,
  val listeners: List<ListenerUse>,
  val includes: List<String>
)

/** An `<extensionPoint>` as written. */
internal data class DeclaredPoint(
  val name: String?,
  val qualifiedName: String?,
  val interfaceName: String?,
  val beanClass: String?,
  val isDynamic: Boolean,
  val area: String,
  val withClauses: List<WithClause>
)

/** `<with attribute|tag="..." implements="...">`: the type the class an extension names there must have. */
internal data class WithClause(
  val name: String,
  val via: String,
  val implements: String
)

/** One child of `<extensions>`: the point by its qualified name, its attributes and its child tags with their text. */
internal data class ExtensionUse(
  val point: String,
  val attributes: Map<String, String>,
  val tags: Map<String, String>
)

/** One `<listener>`: the listener interface it names as its topic, the class that listens, and the bus it is on. */
internal data class ListenerUse(
  val listenerInterface: String,
  val implementation: String?,
  val area: String
)
