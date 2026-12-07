package com.avi12.intellijsvelte.dev.compat

/** A method of the platform an apply calls; [CONSTRUCTOR] names a constructor. */
internal data class Member(
  val type: String,
  val name: String,
  val parameterCount: Int
) {
  override fun toString(): String = "$type.$name/$parameterCount"

  companion object {
    const val CONSTRUCTOR = "<init>"
  }
}

/** What an apply is about to do, with the platform's members it needs beyond what a built plugin calls. */
internal enum class Capability(
  val members: List<Member>
) {
  RESOURCES(
    listOf(
      Member("com.intellij.util.lang.UrlClassLoader", "getClassPath", 0),
      Member("com.intellij.util.lang.ClassPath", "getFiles", 0),
      Member("com.intellij.util.lang.ClassPath", "reset", 1),
      Member("com.intellij.ide.fileTemplates.impl.FileTemplateSettings", "reloadTemplates", 0),
      Member("com.intellij.DynamicBundle", "clearCache", 0)
    )
  ),
  REGISTRATION(listOf(Member("com.intellij.openapi.extensions.ExtensionPoint", "registerExtension", 3))),
  WITHDRAWAL(listOf(Member("com.intellij.openapi.extensions.ExtensionPoint", "unregisterExtension", 1))),
  OWN_POINTS(
    listOf(
      Member("com.intellij.openapi.extensions.impl.ExtensionsAreaImpl", "registerExtensionPoints", 2),
      Member("com.intellij.openapi.extensions.impl.ExtensionsAreaImpl", "unregisterExtensionPoints", 2),
      Member("com.intellij.openapi.extensions.ExtensionPointDescriptor", Member.CONSTRUCTOR, 6)
    )
  ),
  INDEXES(
    listOf(
      Member("com.intellij.util.indexing.FileBasedIndexTumbler", Member.CONSTRUCTOR, 1),
      Member("com.intellij.util.indexing.FileBasedIndexTumbler", "turnOff", 0),
      Member("com.intellij.util.indexing.FileBasedIndexTumbler", "turnOn", 1)
    )
  )
}

/** Asked before anything changes: the failure naming what this build lacks, or null when it has it all. */
internal fun probe(
  capabilities: Set<Capability>,
  has: (Member) -> Boolean
): SwapFailure? {
  val missing = capabilities.flatMap { it.members }.filterNot(has)
  if (missing.isEmpty()) {
    return null
  }
  return SwapFailure(SwapFailureReason.API_MISSING, missing.joinToString())
}

/** Looks the member up without initialising its class; a class that does not link counts as missing. */
internal fun isPresent(
  member: Member,
  loader: ClassLoader
): Boolean =
  runCatching {
    val type = Class.forName(member.type, false, loader)
    val isConstructor = member.name == Member.CONSTRUCTOR
    if (isConstructor) {
      type.declaredConstructors.any { it.parameterCount == member.parameterCount }
    } else {
      (type.methods.asSequence() + type.declaredMethods.asSequence())
        .any { it.name == member.name && it.parameterCount == member.parameterCount }
    }
  }.getOrDefault(false)
