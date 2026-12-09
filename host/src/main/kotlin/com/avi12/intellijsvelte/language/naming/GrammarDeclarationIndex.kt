package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.indexes.OffsetsExternalizer
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.openapi.progress.ProgressManager
import com.intellij.psi.PsiElement
import com.intellij.util.indexing.DataIndexer
import com.intellij.util.indexing.FileBasedIndex
import com.intellij.util.indexing.FileBasedIndexExtension
import com.intellij.util.indexing.FileContent
import com.intellij.util.indexing.ID
import com.intellij.util.io.DataExternalizer
import com.intellij.util.io.EnumeratorStringDescriptor
import com.intellij.util.io.KeyDescriptor
import java.util.Objects

/** The IDE's name of the index of one language's declarations. */
internal fun declarationIndexName(languageId: String): String = "intellij-svelte.declarations.$languageId"

/** The declarations of a tree, at any depth. Without recursion: a chain of operators makes the tree very deep. */
private fun declarationsOf(root: PsiElement): Sequence<GrammarNamedElement> {
  val open = ArrayDeque(listOf(root))
  return generateSequence { open.removeLastOrNull() }
    .onEach { node ->
      ProgressManager.checkCanceled()
      generateSequence(node.lastChild) { it.prevSibling }.forEach(open::addLast)
    }.filterIsInstance<GrammarNamedElement>()
}

/**
 * Every declared name of a language's files and where it is, kept by the IDE and updated as files change: what stubs
 * and a stub index give a hand-written language, as a file-based index, which `dev` can register again. The build
 * writes a subclass per language.
 */
open class GrammarDeclarationIndex(
  private val grammar: HostGrammar
) : FileBasedIndexExtension<String, List<Int>>() {
  private val indexName = ID.create<String, List<Int>>(declarationIndexName(grammar.language.id))

  override fun getName(): ID<String, List<Int>> = indexName

  /** Changes with what the grammar lexes, parses and declares, so the IDE indexes the files again. */
  override fun getVersion(): Int {
    val tables = grammar.tables
    val parsed = tables.rules.hashCode() + tables.lexer.transitions.contentHashCode()
    return Objects.hash(parsed, tables.naming.declarations)
  }

  override fun dependsOnFileContent(): Boolean = true

  override fun getKeyDescriptor(): KeyDescriptor<String> = EnumeratorStringDescriptor.INSTANCE

  override fun getValueExternalizer(): DataExternalizer<List<Int>> = OffsetsExternalizer

  override fun getInputFilter(): FileBasedIndex.InputFilter =
    FileBasedIndex.InputFilter { file ->
      val isDeclaring =
        grammar.tables.naming.declarations
          .isNotEmpty()
      isDeclaring && !file.isDirectory && file.fileType.name == grammar.language.id
    }

  override fun getIndexer(): DataIndexer<String, List<Int>, FileContent> =
    DataIndexer { content ->
      val found = HashMap<String, MutableList<Int>>()
      for (declaration in declarationsOf(content.psiFile)) {
        val name = declaration.nameIdentifier ?: continue
        val offsets = found.getOrPut(name.text) { mutableListOf() }
        offsets.add(name.textRange.startOffset)
        offsets.add(name.textRange.endOffset)
      }
      found
    }
}
