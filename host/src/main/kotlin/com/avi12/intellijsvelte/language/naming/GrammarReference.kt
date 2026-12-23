package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.capabilities.ProjectCapabilities
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.avi12.intellijsvelte.wire.Capability
import com.intellij.openapi.components.service
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiReferenceBase
import com.intellij.psi.search.GlobalSearchScope
import com.intellij.psi.search.PsiSearchHelper
import com.intellij.util.Processor

/** A use of a name: the nearest declaration of its scopes, else one another file of the language shares. */
internal class GrammarReference(
  private val grammar: HostGrammar,
  element: GrammarReferenceElement,
  range: TextRange
) : PsiReferenceBase<GrammarReferenceElement>(element, range) {
  private fun visible(): Sequence<PsiElement> = PsiNameTree.visibleFrom(grammar.tables.naming, element)

  override fun resolve(): PsiElement? {
    val name = value
    return visible().firstOrNull { PsiNameTree.nameOf(it) == name } ?: elsewhere(name)
  }

  /** Looks only into the files the IDE's word index says write the name. */
  private fun elsewhere(name: String): PsiElement? {
    val naming = grammar.tables.naming
    val project = element.project
    val isUnsearchable = naming.exports.isEmpty() || !project.service<ProjectCapabilities>().has(Capability.INDEX)
    if (isUnsearchable) {
      return null
    }
    val own = element.containingFile.originalFile
    var found: PsiElement? = null
    val search =
      Processor<PsiFile> { file ->
        val isOtherOfLanguage = file != own && file.language == grammar.language
        if (isOtherOfLanguage) {
          found = PsiNameTree.exportedBy(naming, file).firstOrNull { PsiNameTree.nameOf(it) == name }
        }
        found == null
      }
    val scope = GlobalSearchScope.projectScope(project)
    PsiSearchHelper.getInstance(project).processAllFilesWithWord(name, scope, search, true)
    return found
  }

  override fun handleElementRename(newElementName: String): PsiElement {
    element.rename(newElementName)
    return element
  }

  override fun getVariants(): Array<Any> = visible().distinctBy(PsiNameTree::nameOf).toList().toTypedArray()
}
