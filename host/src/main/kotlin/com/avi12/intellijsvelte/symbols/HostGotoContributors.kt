package com.avi12.intellijsvelte.symbols

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.projectView.PresentationData
import com.intellij.navigation.ChooseByNameContributorEx
import com.intellij.navigation.ItemPresentation
import com.intellij.navigation.NavigationItem
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.psi.PsiManager
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.util.Processor
import com.intellij.util.indexing.FindSymbolParameters
import com.intellij.util.indexing.IdFilter

/** The app's names in one of the Go to lists, and so in Search Everywhere's tab of the same name. */
abstract class HostGotoContributor :
  ChooseByNameContributorEx,
  HostExtension {
  /** The lists of the app's entries this contributor offers. */
  internal abstract val lists: Set<GoToList>

  override fun processNames(
    processor: Processor<in String>,
    scope: GlobalSearchScope,
    filter: IdFilter?
  ) {
    val project = scope.project ?: return
    entriesOf(project).map { it.name }.distinct().all { processor.process(it) }
  }

  override fun processElementsWithName(
    name: String,
    processor: Processor<in NavigationItem>,
    parameters: FindSymbolParameters
  ) {
    val project = parameters.project
    entriesOf(project).filter { it.name == name }.mapNotNull { itemOf(project, it) }.all { processor.process(it) }
  }

  private fun entriesOf(project: Project): List<GoToEntry> =
    project.service<SymbolIndex>().all().filter { it.goTo in lists }

  /** Go to File lists files of the IDE only, so a file entry is the file itself. */
  private fun itemOf(
    project: Project,
    entry: GoToEntry
  ): NavigationItem? {
    val isPlaceInFile = entry.goTo != GoToList.FILE
    if (isPlaceInFile) {
      return EntryItem(project, entry)
    }
    val file = LocalFileSystem.getInstance().findFileByPath(entry.path) ?: return null
    return PsiManager.getInstance(project).findFile(file)
  }
}

private class EntryItem(
  private val project: Project,
  private val entry: GoToEntry
) : NavigationItem {
  override fun getName(): String = entry.name

  override fun getPresentation(): ItemPresentation {
    val location = entry.container ?: entry.path.substringAfterLast('/')
    return PresentationData(entry.name, location, entry.icon?.let(IconResolver::fromWire), null)
  }

  override fun navigate(requestFocus: Boolean) {
    val file = LocalFileSystem.getInstance().findFileByPath(entry.path) ?: return
    OpenFileDescriptor(project, file, entry.start.coerceAtMost(file.length.toInt())).navigate(requestFocus)
  }

  override fun canNavigate(): Boolean = true

  override fun canNavigateToSource(): Boolean = true
}

/** Go to Class. */
class HostGotoClassContributor : HostGotoContributor() {
  override val lists = setOf(GoToList.CLASS)
}

/** Go to Symbol lists classes too, as the IDE's own does. */
class HostGotoSymbolContributor : HostGotoContributor() {
  override val lists = setOf(GoToList.SYMBOL, GoToList.CLASS)
}

/** Go to File. */
class HostGotoFileContributor : HostGotoContributor() {
  override val lists = setOf(GoToList.FILE)
}
