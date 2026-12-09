package com.avi12.intellijsvelte.metadata.classes.read

import com.avi12.intellijsvelte.metadata.classes.Annotations
import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.classes.RawMethod
import com.avi12.intellijsvelte.metadata.classes.className
import com.avi12.intellijsvelte.metadata.classes.internalName
import com.avi12.intellijsvelte.metadata.classes.kotlin.KotlinDeclarations
import com.avi12.intellijsvelte.metadata.classes.typeName
import com.avi12.intellijsvelte.metadata.model.KotlinMember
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

  fun read(raw: RawClass): TypeInfo {
    val declared = KotlinDeclarations.of(raw)?.members.orEmpty()
    return TypeInfo(
      name = className(raw.name),
      kind = kindOf(raw),
      superTypes = superTypes(raw).map(::className).sorted(),
      apiStatus = apiStatus(raw),
      isKotlin = raw.isKotlin,
      signature = raw.signature,
      members =
        raw.methods
          .filter { it.isVisible && !it.isCompilerMade && it.name != STATIC_INITIALIZER }
          .map { member(it, raw.isKotlin, declared[it.name + it.descriptor]) }
          .sortedWith(compareBy({ it.name }, { it.jvmDescriptor }))
    )
  }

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

  private fun member(
    method: RawMethod,
    isKotlin: Boolean,
    declared: KotlinMember?
  ): Member {
    val types = Type.getArgumentTypes(method.descriptor).map(::typeName)
    val descriptors = method.annotations.map { it.descriptor }
    // Kotlin says what may be null for each of its parameters, the receiver of an extension first
    val kotlinParameters = declared?.let { listOfNotNull(it.receiver) + it.parameters }.orEmpty()
    return Member(
      name = method.name,
      jvmDescriptor = method.descriptor,
      signature = method.signature,
      parameters =
        types.mapIndexed { index, type ->
          Parameter(
            name = method.parameterNames.getOrNull(index),
            type = type,
            isNullable =
              kotlinParameters.getOrNull(index)?.isNullable
                ?: Annotations.nullability(method.parameterAnnotations.getOrNull(index).orEmpty()),
            nullableArguments = method.nullableArguments[index]
          )
        },
      returnType = typeName(Type.getReturnType(method.descriptor)),
      isReturnNullable = declared?.result?.isNullable ?: Annotations.nullability(descriptors),
      isStatic = method.isStatic,
      isAbstract = method.isAbstract,
      isFinal = method.isFinal,
      kotlin = declared,
      // A Kotlin suspend function compiles to a method whose last parameter is the continuation
      isSuspend = isKotlin && types.lastOrNull() == CONTINUATION,
      apiStatus = Annotations.apiStatus(descriptors)
    )
  }
}
