package com.avi12.intellijsvelte.indexes

import com.intellij.util.io.DataExternalizer
import com.intellij.util.io.DataInputOutputUtil
import java.io.DataInput
import java.io.DataOutput

internal object OffsetsExternalizer : DataExternalizer<List<Int>> {
  override fun save(
    out: DataOutput,
    value: List<Int>
  ) {
    DataInputOutputUtil.writeINT(out, value.size)
    value.forEach { DataInputOutputUtil.writeINT(out, it) }
  }

  override fun read(input: DataInput): List<Int> {
    val size = DataInputOutputUtil.readINT(input)
    return List(size) { DataInputOutputUtil.readINT(input) }
  }
}
