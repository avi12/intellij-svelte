package com.avi12.intellijsvelte.bridge.resolve

import java.lang.reflect.Constructor
import java.lang.reflect.Method

/** One JVM type as a descriptor spells it: a primitive by its letter, a class by its name, an array of either. */
internal sealed interface JvmType {
  data class Primitive(
    val code: Char
  ) : JvmType

  data class Reference(
    val name: String
  ) : JvmType

  data class ArrayOf(
    val element: JvmType
  ) : JvmType
}

/** The parameters and the result of a method, as `(Ljava/lang/String;I)V` spells them. */
internal data class MethodShape(
  val parameters: List<JvmType>,
  val result: JvmType
)

internal object JvmDescriptor {
  private const val PRIMITIVES = "ZBCSIJFDV"

  fun parseMethod(descriptor: String): MethodShape {
    require(descriptor.startsWith("(") && ')' in descriptor) { "'$descriptor' is not a JVM method descriptor" }
    val close = descriptor.indexOf(')')
    val parameters = mutableListOf<JvmType>()
    var position = 1

    fun hasParameter() = position < close
    while (hasParameter()) {
      val (type, next) = readType(descriptor, position)
      parameters += type
      position = next
    }
    return MethodShape(parameters, readType(descriptor, close + 1).first)
  }

  fun of(method: Method): String = method.parameterTypes.joinToString("", "(", ")") { of(it) } + of(method.returnType)

  fun of(constructor: Constructor<*>): String = constructor.parameterTypes.joinToString("", "(", ")V") { of(it) }

  fun of(type: Class<*>): String =
    when {
      type.isArray -> "[" + of(type.componentType)
      type.isPrimitive -> primitiveCode(type).toString()
      else -> "L" + type.name.replace('.', '/') + ";"
    }

  private fun readType(
    descriptor: String,
    start: Int
  ): Pair<JvmType, Int> {
    val code = descriptor.getOrNull(start) ?: throw IllegalArgumentException("'$descriptor' ends inside a type")
    return when {
      code == '[' -> {
        readType(descriptor, start + 1).let { (element, next) -> JvmType.ArrayOf(element) to next }
      }

      code == 'L' -> {
        val end = descriptor.indexOf(';', start)
        require(end > start) { "'$descriptor' has a class name with no ';'" }
        JvmType.Reference(descriptor.substring(start + 1, end).replace('/', '.')) to end + 1
      }

      code in PRIMITIVES -> {
        JvmType.Primitive(code) to start + 1
      }

      else -> {
        throw IllegalArgumentException("'$descriptor' has an unknown type '$code' at $start")
      }
    }
  }

  private fun primitiveCode(type: Class<*>): Char =
    when (type) {
      Boolean::class.javaPrimitiveType -> 'Z'
      Byte::class.javaPrimitiveType -> 'B'
      Char::class.javaPrimitiveType -> 'C'
      Short::class.javaPrimitiveType -> 'S'
      Int::class.javaPrimitiveType -> 'I'
      Long::class.javaPrimitiveType -> 'J'
      Float::class.javaPrimitiveType -> 'F'
      Double::class.javaPrimitiveType -> 'D'
      else -> 'V'
    }
}
