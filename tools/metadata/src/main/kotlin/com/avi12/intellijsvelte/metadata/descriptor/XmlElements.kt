package com.avi12.intellijsvelte.metadata.descriptor

import org.w3c.dom.Element
import org.w3c.dom.Node

/** The value of an attribute, or null when the element does not carry it. */
internal fun Element.attribute(name: String): String? = getAttribute(name).takeIf { hasAttribute(name) }

internal fun Element.attributeMap(): Map<String, String> =
  (0 until attributes.length).associate { index -> attributes.item(index).let { it.nodeName to it.nodeValue } }

/** The child elements, all of them or those with one tag. */
internal fun Element.children(tag: String? = null): List<Element> =
  (0 until childNodes.length)
    .map(childNodes::item)
    .filterIsInstance<Element>()
    .filter { tag == null || it.tagName == tag }

internal fun Element.descendants(tag: String): List<Element> {
  val found = getElementsByTagName(tag)
  return (0 until found.length)
    .map(
      found::item
    ).filter { it.nodeType == Node.ELEMENT_NODE }
    .filterIsInstance<Element>()
}
