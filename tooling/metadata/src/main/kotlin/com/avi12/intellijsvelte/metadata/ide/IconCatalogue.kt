package com.avi12.intellijsvelte.metadata.ide

import com.avi12.intellijsvelte.metadata.classes.Annotations
import java.nio.file.Path

/**
 * The icons an IDE names in code: the `static final Icon` fields of the holder classes in `com.intellij.icons`
 * (`AllIcons` and its nested classes), written as the code writes them, `AllIcons.Actions.Copy`. A holder marked
 * `@ApiStatus.Internal` is left out, since a plugin may not use it.
 */
internal object IconCatalogue {
  private const val HOLDER_PACKAGE = "com/intellij/icons/"
  private const val ICON_DESCRIPTOR = "Ljavax/swing/Icon;"
  private const val INTERNAL = "internal"

  fun build(home: Path): List<String> =
    JarIndex(IdeLayout.owners(home).flatMap { it.jars }).use { index -> names(index) }

  fun names(index: JarIndex): List<String> {
    val holders =
      index
        .classNamesByJar()
        .flatten()
        .filter { it.startsWith(HOLDER_PACKAGE) }
        .filterNot { it.substringAfterLast('/').substringBefore('$').let { outer -> isInternal(index, outer) } }
    return holders
      .flatMap { holder -> iconFields(index, holder).map { "${displayName(holder)}.$it" } }
      .distinct()
      .sorted()
  }

  private fun isInternal(
    index: JarIndex,
    outer: String
  ): Boolean {
    val raw = index.read("$HOLDER_PACKAGE$outer") ?: return false
    return INTERNAL in Annotations.apiStatus(raw.annotations.map { it.descriptor })
  }

  private fun iconFields(
    index: JarIndex,
    holder: String
  ): List<String> =
    index
      .read(holder)
      ?.fields
      .orEmpty()
      .filter { it.isStatic && it.descriptor == ICON_DESCRIPTOR }
      .map { it.name }

  /** `com/intellij/icons/AllIcons$Actions` as `AllIcons.Actions`. */
  private fun displayName(holder: String): String = holder.removePrefix(HOLDER_PACKAGE).replace('$', '.')
}
