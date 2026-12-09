package com.avi12.intellijsvelte.metadata.classes

import com.avi12.intellijsvelte.metadata.classes.read.TypeReader
import com.avi12.intellijsvelte.metadata.ide.JarIndex

/**
 * The classes the model describes: the roots (base types and bean classes), everything they extend, and the types
 * their methods take and return, that many steps out. A type the jars do not hold (the JDK's) is left out.
 */
internal class ReachableTypes(
  private val index: JarIndex
) {
  fun collect(
    roots: Collection<String>,
    depth: Int
  ): List<RawClass> {
    val seen = LinkedHashMap<String, RawClass>()
    var frontier = roots.map(::internalName).toSet()
    repeat(depth + 1) {
      val added = addWithSuperTypes(frontier, seen)
      frontier = added.flatMap(TypeReader::referenced).toSet()
    }
    return seen.values.toList()
  }

  private fun addWithSuperTypes(
    names: Set<String>,
    seen: MutableMap<String, RawClass>
  ): List<RawClass> {
    val added = mutableListOf<RawClass>()
    val pending = ArrayDeque(names)
    while (pending.isNotEmpty()) {
      val name = pending.removeFirst()
      val raw = name.takeIf { it !in seen }?.let(index::read)
      val isFound = raw != null
      if (isFound) {
        seen[name] = raw
        added += raw
        // The permitted subclasses of a sealed base are what a plugin extends instead of it
        pending += TypeReader.superTypes(raw) + raw.permitted
      }
    }
    return added
  }
}
