package com.avi12.intellijsvelte.metadata.classes

import org.objectweb.asm.Opcodes

/** A class file as read, before anything is made of it: names are JVM internal names and descriptors. */
internal data class RawClass(
  val name: String,
  val access: Int,
  val superName: String?,
  val interfaces: List<String>,
  val signature: String?,
  val annotations: List<RawAnnotation>,
  val fields: List<RawField>,
  val methods: List<RawMethod>,
  val permitted: List<String>
) {
  val isPublic: Boolean get() = access and Opcodes.ACC_PUBLIC != 0
  val isInterface: Boolean get() = access and Opcodes.ACC_INTERFACE != 0
  val isAbstract: Boolean get() = access and Opcodes.ACC_ABSTRACT != 0
  val isEnum: Boolean get() = access and Opcodes.ACC_ENUM != 0
  val isFinal: Boolean get() = access and Opcodes.ACC_FINAL != 0
  val isAnnotation: Boolean get() = access and Opcodes.ACC_ANNOTATION != 0
  val isKotlin: Boolean get() = metadata != null

  /** The values of `@kotlin.Metadata`, which a Kotlin class file carries. */
  val metadata: Map<String, Any>? get() = annotations.firstOrNull { it.descriptor == KOTLIN_METADATA }?.values

  private companion object {
    const val KOTLIN_METADATA = "Lkotlin/Metadata;"
  }
}

/** An annotation and the plain values it carries (strings, numbers, booleans, enum constant names). */
internal data class RawAnnotation(
  val descriptor: String,
  val values: Map<String, Any>
)

internal data class RawField(
  val name: String,
  val descriptor: String,
  val signature: String?,
  val access: Int,
  val annotations: List<RawAnnotation>
) {
  val isStatic: Boolean get() = access and Opcodes.ACC_STATIC != 0
  val isEnumConstant: Boolean get() = access and Opcodes.ACC_ENUM != 0
}

internal data class RawMethod(
  val name: String,
  val descriptor: String,
  val signature: String?,
  val access: Int,
  val annotations: List<RawAnnotation>,
  val parameterNames: List<String?>,
  val parameterAnnotations: List<List<String>>,
  /** Per parameter, the positions of its type arguments a type annotation marks nullable. */
  val nullableArguments: Map<Int, List<Int>>
) {
  val isStatic: Boolean get() = access and Opcodes.ACC_STATIC != 0
  val isAbstract: Boolean get() = access and Opcodes.ACC_ABSTRACT != 0
  val isFinal: Boolean get() = access and Opcodes.ACC_FINAL != 0
  val isVisible: Boolean get() = access and (Opcodes.ACC_PUBLIC or Opcodes.ACC_PROTECTED) != 0
  val isCompilerMade: Boolean get() = access and (Opcodes.ACC_SYNTHETIC or Opcodes.ACC_BRIDGE) != 0
}
