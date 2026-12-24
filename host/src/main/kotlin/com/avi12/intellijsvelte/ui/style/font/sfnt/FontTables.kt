package com.avi12.intellijsvelte.ui.style.font.sfnt

import java.nio.ByteBuffer

private const val HEADER = 12
private const val RECORD = 16
private const val TAG = 4
private const val STEP = 4
private const val COUNT_AT = 4

/** The tables of a TrueType or OpenType file by their tags, to change some and write a file again. */
internal class FontTables private constructor(
  private val flavor: Int,
  private val tables: Map<String, ByteArray>
) {
  operator fun get(tag: String): ByteBuffer? = tables[tag]?.let(ByteBuffer::wrap)

  /** The same font with some tables in the place of its own, null for one that goes. */
  fun with(changed: Map<String, ByteArray?>): FontTables {
    val next = (tables + changed).mapNotNull { (tag, bytes) -> bytes?.let { tag to it } }
    return FontTables(flavor, next.toMap())
  }

  fun toBytes(): ByteArray {
    val sorted = tables.toSortedMap()
    val bodies = sorted.values.sumOf { padded(it.size) }
    val file = ByteBuffer.allocate(HEADER + sorted.size * RECORD + bodies)
    val power = Integer.highestOneBit(sorted.size)
    file.putInt(flavor)
    file.putWord(sorted.size)
    file.putWord(power * RECORD)
    file.putWord(Integer.numberOfTrailingZeros(power))
    file.putWord((sorted.size - power) * RECORD)
    var offset = HEADER + sorted.size * RECORD
    for ((tag, bytes) in sorted) {
      file.put(tag.toByteArray(Charsets.ISO_8859_1))
      file.putInt(checksum(bytes))
      file.putInt(offset)
      file.putInt(bytes.size)
      file.duplicate().position(offset).put(bytes)
      offset += padded(bytes.size)
    }
    return file.array()
  }

  private fun checksum(bytes: ByteArray): Int {
    val words = ByteBuffer.wrap(bytes.copyOf(padded(bytes.size)))
    return (0 until words.capacity() step STEP).sumOf(words::getInt)
  }

  private fun padded(size: Int) = (size + STEP - 1) / STEP * STEP

  companion object {
    fun read(file: ByteArray): FontTables {
      val bytes = ByteBuffer.wrap(file)
      val tables =
        (0 until bytes.word(COUNT_AT)).associate { index ->
          val record = HEADER + index * RECORD
          val tag = String(file, record, TAG, Charsets.ISO_8859_1)
          val offset = bytes.getInt(record + TAG * 2)
          tag to file.copyOfRange(offset, offset + bytes.getInt(record + TAG * 2 + STEP))
        }
      return FontTables(bytes.getInt(0), tables)
    }
  }
}

/** A number of two bytes, never below zero. */
internal fun ByteBuffer.word(index: Int): Int = getShort(index).toUShort().toInt()

internal fun ByteBuffer.word(): Int = getShort().toUShort().toInt()

internal fun ByteBuffer.byte(): Int = get().toUByte().toInt()

internal fun ByteBuffer.putWord(value: Int): ByteBuffer = putShort(value.toShort())
