package com.avi12.intellijsvelte.media

internal fun ByteArray.startsWith(prefix: ByteArray) =
  size >= prefix.size && prefix.indices.all { this[it] == prefix[it] }

/** [length] bytes from [from], or null when the array ends first. */
internal fun ByteArray.slice(
  from: Int,
  length: Int
) = when {
  from + length <= size -> copyOfRange(from, from + length)
  else -> null
}

/** Where [needle] first occurs, or -1. */
internal fun ByteArray.indexOf(needle: ByteArray): Int =
  (0..size - needle.size).firstOrNull { at -> needle.indices.all { this[at + it] == needle[it] } } ?: -1

/** The big-endian unsigned number the bytes make. */
internal fun ByteArray.bigEndian() =
  fold(0L) { total, byte ->
    (total shl Byte.SIZE_BITS) or
      (byte.toLong() and BYTE_MASK)
  }

private const val BYTE_MASK = 0xffL
