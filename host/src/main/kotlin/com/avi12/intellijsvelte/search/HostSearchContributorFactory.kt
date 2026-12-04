package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.ide.actions.searcheverywhere.SearchEverywhereContributor
import com.intellij.ide.actions.searcheverywhere.SearchEverywhereContributorFactory
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.project.Project

/** Makes the plugin's tab each time Search Everywhere opens, so an edit of the provider shows at the next opening. */
class HostSearchContributorFactory : SearchEverywhereContributorFactory<Any> {
  override fun isAvailable(project: Project): Boolean = LanguageKind.SEARCH.active(project).isNotEmpty()

  override fun createContributor(initEvent: AnActionEvent): SearchEverywhereContributor<Any> {
    val project = checkNotNull(initEvent.project) { "Search Everywhere opens in a project" }
    return HostSearchContributor(project, LanguageKind.SEARCH.active(project).first())
  }
}
