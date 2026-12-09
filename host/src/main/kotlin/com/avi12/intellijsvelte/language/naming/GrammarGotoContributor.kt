package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.ide.projectView.PresentationData
import com.intellij.navigation.ChooseByNameContributorEx
import com.intellij.navigation.ItemPresentation
import com.intellij.navigation.NavigationItem
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.util.Processor
import com.intellij.util.indexing.FileBasedIndex
import com.intellij.util.indexing.FindSymbolParameters
import com.intellij.util.indexing.ID
import com.intellij.util.indexing.IdFilter

private class DeclarationItem(
  private val project: Project,
  private val declared: String,
  private val file: VirtualFile,
  private val offset: Int
) : NavigationItem {
  override fun getName(): String = declared

  override fun getPresentation(): ItemPresentation = PresentationData(declared, file.name, file.fileType.icon, null)

  override fun navigate(requestFocus: Boolean) {
    OpenFileDescriptor(project, file, offset).navigate(requestFocus)
  }

  override fun canNavigate(): Boolean = file.isValid

  override fun canNavigateToSource(): Boolean = canNavigate()
}

/** Go to Symbol over a language's declarations, from its index. The build writes a subclass per language. */
open class GrammarGotoContributor(
  private val grammar: HostGrammar
) : ChooseByNameContributorEx {
  private fun findIndexId(): ID<String, List<Int>>? = ID.findByName(declarationIndexName(grammar.language.id))

  override fun processNames(
    processor: Processor<in String>,
    scope: GlobalSearchScope,
    filter: IdFilter?
  ) {
    val id = findIndexId() ?: return
    FileBasedIndex.getInstance().processAllKeys(id, processor, scope, filter)
  }

  override fun processElementsWithName(
    name: String,
    processor: Processor<in NavigationItem>,
    parameters: FindSymbolParameters
  ) {
    val id = findIndexId() ?: return
    val project = parameters.project
    val collect =
      FileBasedIndex.ValueProcessor { file: VirtualFile, offsets: List<Int> ->
        offsets.chunked(2).all { (start, _) -> processor.process(DeclarationItem(project, name, file, start)) }
      }
    FileBasedIndex.getInstance().processValues(id, name, null, collect, parameters.searchScope)
  }
}
