package com.avi12.intellijsvelte.indexes

import com.intellij.openapi.progress.ProgressManager
import com.intellij.util.indexing.DataIndexer
import com.intellij.util.indexing.FileBasedIndex
import com.intellij.util.indexing.FileBasedIndexExtension
import com.intellij.util.indexing.FileContent
import com.intellij.util.indexing.ID
import com.intellij.util.io.DataExternalizer
import com.intellij.util.io.EnumeratorStringDescriptor
import com.intellij.util.io.KeyDescriptor

/**
 * The one index behind every `<name>.index.ts`: the build writes a class of it for each, which names the index. The
 * definition is read from the settings as it is needed, so a development run's new one is used once it registers.
 */
open class HostFileIndex(
  private val id: String
) : FileBasedIndexExtension<String, List<Int>>() {
  private val indexName = ID.create<String, List<Int>>(id)

  private val definition: IndexDefinition?
    get() = IndexSettings.definitions.firstOrNull { it.id == id }

  override fun getName(): ID<String, List<Int>> = indexName

  override fun getVersion(): Int = definition?.version ?: 0

  override fun dependsOnFileContent(): Boolean = true

  override fun getKeyDescriptor(): KeyDescriptor<String> = EnumeratorStringDescriptor.INSTANCE

  override fun getValueExternalizer(): DataExternalizer<List<Int>> = OffsetsExternalizer

  override fun getInputFilter(): FileBasedIndex.InputFilter =
    FileBasedIndex.InputFilter { file ->
      val isText = !file.isDirectory && !file.fileType.isBinary
      isText && definition?.covers(file.name) == true
    }

  override fun getIndexer(): DataIndexer<String, List<Int>, FileContent> =
    DataIndexer { content ->
      definition?.entriesOf(content.contentAsText) { ProgressManager.checkCanceled() }.orEmpty()
    }
}
