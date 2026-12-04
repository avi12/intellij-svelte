package com.avi12.intellijsvelte.search

import com.intellij.ide.actions.searcheverywhere.SearchEverywhereContributor
import com.intellij.openapi.project.Project

/** A search tab that tells `chrome.omnibox` how its input went; the platform disposes it when the search closes. */
internal abstract class OmniboxContributor : SearchEverywhereContributor<Any> {
  protected abstract val project: Project

  protected val input by lazy { OmniboxInput(project) }

  override fun dispose() = input.close()
}
