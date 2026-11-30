package com.avi12.intellijsvelte.bridge.resolve

import java.io.DataInputStream

/** What `@ApiStatus` says of one class, and of its members by `name` plus descriptor. */
internal data class ApiStatusFlags(
  val isInternal: Boolean = false,
  val isNonExtendable: Boolean = false,
  val isOverrideOnly: Boolean = false
) {
  val isEmpty: Boolean
    get() = !isInternal && !isNonExtendable && !isOverrideOnly
}

internal data class ClassApiStatus(
  val ofClass: ApiStatusFlags,
  val ofMembers: Map<String, ApiStatusFlags>
)

/**
 * Reads `@ApiStatus.Internal`, `NonExtendable` and `OverrideOnly` from the bytes of a class file: the annotations are
 * kept in the file only, never at run time, so reflection cannot see them.
 */
internal object ClassFileStatus {
  private const val MAGIC = 0xCAFEBABE.toInt()
  private const val PREFIX = "Lorg/jetbrains/annotations/ApiStatus$"
  private const val VISIBLE = "RuntimeVisibleAnnotations"
  private const val INVISIBLE = "RuntimeInvisibleAnnotations"
  private const val VERSION_BYTES = 4
  private const val CLASS_HEADER_BYTES = 6
  private const val FIELDS_AND_METHODS = 2
  private const val TAG_UTF8 = 1
  private const val TAG_METHOD_HANDLE = 15
  private val FOUR_BYTE_TAGS = setOf(3, 4, 9, 10, 11, 12, 17, 18)
  private val EIGHT_BYTE_TAGS = setOf(5, 6)

  fun parse(bytes: ByteArray): ClassApiStatus {
    val input = DataInputStream(bytes.inputStream())
    check(input.readInt() == MAGIC) { "not a class file" }
    input.skipBytes(VERSION_BYTES)
    val utf8 = readConstants(input)
    input.skipBytes(CLASS_HEADER_BYTES)
    repeat(input.readUnsignedShort()) { input.skipBytes(Short.SIZE_BYTES) }
    val members = HashMap<String, ApiStatusFlags>()
    repeat(FIELDS_AND_METHODS) {
      repeat(input.readUnsignedShort()) {
        input.skipBytes(Short.SIZE_BYTES)
        val key = utf8[input.readUnsignedShort()] + utf8[input.readUnsignedShort()]
        members[key] = readAttributes(input, utf8)
      }
    }
    return ClassApiStatus(readAttributes(input, utf8), members.filterValues { !it.isEmpty })
  }

  private fun readConstants(input: DataInputStream): Map<Int, String> {
    val utf8 = HashMap<Int, String>()
    val count = input.readUnsignedShort()
    var index = 1

    fun hasConstant() = index < count
    while (hasConstant()) {
      val tag = input.readUnsignedByte()
      when (tag) {
        TAG_UTF8 -> utf8[index] = input.readUTF()
        in FOUR_BYTE_TAGS -> input.skipBytes(Int.SIZE_BYTES)
        in EIGHT_BYTE_TAGS -> input.skipBytes(Long.SIZE_BYTES)
        TAG_METHOD_HANDLE -> input.skipBytes(Short.SIZE_BYTES + 1)
        else -> input.skipBytes(Short.SIZE_BYTES)
      }
      index +=
        when {
          tag in EIGHT_BYTE_TAGS -> 2
          else -> 1
        }
    }
    return utf8
  }

  private fun readAttributes(
    input: DataInputStream,
    utf8: Map<Int, String>
  ): ApiStatusFlags {
    var flags = ApiStatusFlags()
    repeat(input.readUnsignedShort()) {
      val name = utf8[input.readUnsignedShort()]
      val length = input.readInt()
      val isAnnotationTable = name == VISIBLE || name == INVISIBLE
      if (isAnnotationTable) {
        flags = merge(flags, readAnnotations(input, utf8))
      } else {
        input.skipBytes(length)
      }
    }
    return flags
  }

  private fun merge(
    first: ApiStatusFlags,
    second: ApiStatusFlags
  ) = ApiStatusFlags(
    first.isInternal || second.isInternal,
    first.isNonExtendable || second.isNonExtendable,
    first.isOverrideOnly || second.isOverrideOnly
  )

  private fun readAnnotations(
    input: DataInputStream,
    utf8: Map<Int, String>
  ): ApiStatusFlags {
    val types = List(input.readUnsignedShort()) { readAnnotation(input, utf8) }
    return ApiStatusFlags(
      isInternal = types.contains("${PREFIX}Internal;"),
      isNonExtendable = types.contains("${PREFIX}NonExtendable;"),
      isOverrideOnly = types.contains("${PREFIX}OverrideOnly;")
    )
  }

  private fun readAnnotation(
    input: DataInputStream,
    utf8: Map<Int, String>
  ): String? {
    val type = utf8[input.readUnsignedShort()]
    repeat(input.readUnsignedShort()) {
      input.skipBytes(Short.SIZE_BYTES)
      skipElementValue(input, utf8)
    }
    return type
  }

  private fun skipElementValue(
    input: DataInputStream,
    utf8: Map<Int, String>
  ) {
    when (input.readUnsignedByte().toChar()) {
      'e' -> input.skipBytes(Short.SIZE_BYTES * 2)
      '@' -> readAnnotation(input, utf8)
      '[' -> repeat(input.readUnsignedShort()) { skipElementValue(input, utf8) }
      else -> input.skipBytes(Short.SIZE_BYTES)
    }
  }
}
