package com.avi12.intellijsvelte.bridge.values

import com.avi12.intellijsvelte.bridge.BridgeFailure
import kotlin.math.abs

/** The JSON number to the Java type a parameter asks for: integers must be whole and fit, never silently cut. */
internal object Scalars {
  private const val MAX_SAFE_INTEGER = 9_007_199_254_740_992.0
  private val BOXED: Map<Class<*>, Class<*>> =
    listOf(
      Boolean::class,
      Byte::class,
      Char::class,
      Short::class,
      Int::class,
      Long::class,
      Float::class,
      Double::class
    ).associate { type -> requireNotNull(type.javaPrimitiveType) to type.javaObjectType }
  private val BOXED_TYPES = BOXED.values.toSet()

  fun boxed(type: Class<*>): Class<*> = BOXED[type] ?: type

  fun isScalar(type: Class<*>) = type.isPrimitive || type in BOXED_TYPES

  fun narrow(
    value: Double,
    boxed: Class<*>
  ): Any =
    when (boxed) {
      Double::class.javaObjectType -> {
        value
      }

      Float::class.javaObjectType -> {
        value.toFloat()
      }

      Byte::class.javaObjectType -> {
        whole(
          value,
          Byte.MIN_VALUE.toDouble(),
          Byte.MAX_VALUE.toDouble(),
          "byte"
        ).toInt().toByte()
      }

      Short::class.javaObjectType -> {
        whole(
          value,
          Short.MIN_VALUE.toDouble(),
          Short.MAX_VALUE.toDouble(),
          "short"
        ).toInt().toShort()
      }

      Int::class.javaObjectType -> {
        whole(value, Int.MIN_VALUE.toDouble(), Int.MAX_VALUE.toDouble(), "int").toInt()
      }

      Long::class.javaObjectType -> {
        whole(value, -MAX_SAFE_INTEGER, MAX_SAFE_INTEGER, "long").toLong()
      }

      else -> {
        throw BridgeFailure("a number cannot be passed where ${boxed.name} is expected")
      }
    }

  /** A number sent where the type is open: an int when it is whole and fits, a long when whole, else a double. */
  fun natural(value: Double): Any =
    when {
      value != Math.rint(value) || abs(value) > MAX_SAFE_INTEGER -> value
      abs(value) <= Int.MAX_VALUE -> value.toInt()
      else -> value.toLong()
    }

  private fun whole(
    value: Double,
    min: Double,
    max: Double,
    name: String
  ): Double {
    val isWholeAndFits = value == Math.rint(value) && value in min..max
    if (!isWholeAndFits) {
      throw BridgeFailure("$value is not a $name (a whole number from ${min.toLong()} to ${max.toLong()})")
    }
    return value
  }
}
