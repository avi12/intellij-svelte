package com.avi12.intellijsvelte.settings

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.ui.search.SearchableOptionContributor
import com.intellij.ide.ui.search.SearchableOptionProcessor

/** A settings page and the words besides its title that the Settings search finds it by. */
internal data class SearchedPage(
  val id: String,
  val title: String,
  val keywords: List<String>
)

/**
 * Tells the Settings search which words open which page. The build writes a subclass that lists the pages whose
 * options name `searchableKeywords`.
 */
open class HostSearchableOptions internal constructor(
  private val pages: List<SearchedPage>
) : SearchableOptionContributor(),
  HostExtension {
  override fun processOptions(processor: SearchableOptionProcessor) {
    for (page in pages) {
      for (keyword in page.keywords) {
        processor.addOptions(keyword, null, keyword, page.id, page.title, false)
      }
    }
  }
}
