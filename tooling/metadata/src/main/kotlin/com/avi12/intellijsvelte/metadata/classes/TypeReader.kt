package com.avi12.intellijsvelte.metadata.classes

import com.avi12.intellijsvelte.metadata.model.Member
import com.avi12.intellijsvelte.metadata.model.Parameter
import com.avi12.intellijsvelte.metadata.model.TypeInfo
import com.avi12.intellijsvelte.metadata.model.Words
import org.objectweb.asm.Type

/** Turns a class file into the model's view of a type: what it is, what it extends, and its visible methods. */
internal object TypeReader {
  private const val OBJECT = "java/lang/Object"
  private const val CONTINUATION = "kotlin.coroutines.Continuation"
  private const val STATIC_INITIALIZER = "<clinit>"
  private const val GET_PREFIX = "get"

  fun kindOf(raw: RawClass): String =
    when {
      raw.isAnnotation -> Words.KIND_ANNOTATION
      raw.isInterface -> Words.KIND_INTERFACE
      raw.isEnum -> Words.KIND_ENUM
      raw.isAbstract -> Words.KIND_ABSTRACT_CLASS
      else -> Words.KIND_CLASS
    }

  fun superTypes(raw: RawClass): List<String> = (listOfNotNull(raw.superName) + raw.interfaces).filter { it != OBJECT }

  fun apiStatus(raw: RawClass): List<String> = Annotations.apiStatus(raw.annotations.map { it.descriptor })

  fun read(raw: RawClass): TypeInfo =
    TypeInfo(
      name = className(raw.name),
      kind = kindOf(raw),
      superTypes = superTypes(raw).map(::className).sorted(),
      apiStatus = apiStatus(raw),
      isKotlin = raw.isKotlin,
      signature = raw.signature,
      members =
        raw.methods
          .filter { it.isVisible && !it.isCompilerMade && it.name != STATIC_INITIALIZER }
          .map { member(it, raw.isKotlin, raw.kotlinNames) }
          .sortedWith(compareBy({ it.name }, { it.jvmDescriptor }))
    )

  /** The classes a type's visible methods take and return, as JVM internal names. */
  fun referenced(raw: RawClass): Set<String> =
    raw.methods
      .filter { it.isVisible && !it.isCompilerMade }
      .flatMap { Type.getArgumentTypes(it.descriptor).toList() + Type.getReturnType(it.descriptor) }
      .mapNotNull(::objectName)
      .toSet()

  private fun objectName(type: Type): String? {
    val element = type.takeIf { it.sort != Type.ARRAY } ?: type.elementType
    return element.takeIf { it.sort == Type.OBJECT }?.internalName
  }

  /**
   * Whether a getter of a Kotlin class is a property's: Kotlin lists the names a class declares, and a property
   * `val presentableName` is there as `presentableName`, where `fun getPresentableName()` is not. A property named
   * `isX` has its own name for a getter, so it cannot be told from `fun isX()`; it is taken for a function.
   */
  private fun isProperty(
    name: String,
    kotlinNames: Set<String>
  ): Boolean {
    val isGetter = name.startsWith(GET_PREFIX) && name.length > GET_PREFIX.length
    return isGetter && name.removePrefix(GET_PREFIX).replaceFirstChar { it.lowercase() } in kotlinNames
  }

  private fun member(
    method: RawMethod,
    isKotlin: Boolean,
    kotlinNames: Set<String>
  ): Member {
    val types = Type.getArgumentTypes(method.descriptor).map(::typeName)
    val descriptors = method.annotations.map { it.descriptor }
    return Member(
      name = method.name,
      jvmDescriptor = method.descriptor,
      signature = method.signature,
      parameters =
        types.mapIndexed { index, type ->
          Parameter(
            name = method.parameterNames.getOrNull(index),
            type = type,
            isNullable = Annotations.nullability(method.parameterAnnotations.getOrNull(index).orEmpty())
          )
        },
      returnType = typeName(Type.getReturnType(method.descriptor)),
      isReturnNullable = Annotations.nullability(descriptors),
      isStatic = method.isStatic,
      isAbstract = method.isAbstract,
      isFinal = method.isFinal,
      isKotlinProperty = isKotlin.takeIf { it }?.let { isProperty(method.name, kotlinNames) },
      // A Kotlin suspend function compiles to a method whose last parameter is the continuation
      isSuspend = isKotlin && types.lastOrNull() == CONTINUATION,
      apiStatus = Annotations.apiStatus(descriptors)
    )
  }
}
