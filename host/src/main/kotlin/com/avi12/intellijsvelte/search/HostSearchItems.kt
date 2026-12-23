package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ide.BrowserUtil
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.application.EDT
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.platform.searchEverywhere.SeItem
import com.intellij.platform.searchEverywhere.SeItemsProvider
import com.intellij.platform.searchEverywhere.SeItemsProviderFactory
import com.intellij.platform.searchEverywhere.SeParams
import com.intellij.platform.searchEverywhere.presentations.SeBasicItemPresentationBuilder
import com.intellij.platform.searchEverywhere.presentations.SeItemPresentation
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.future.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

private const val TIMEOUT_MS = 5000L

/**
 * The items of one search entrypoint ([provider], its file's name) in Search Everywhere: a subclass the build writes
 * per entrypoint names it, as a descriptor entry cannot tell a shared class which entrypoint it is.
 */
open class HostSearchItemsProviderFactory(
  private val provider: String
) : SeItemsProviderFactory,
  HostExtension {
  override val id: String get() = SearchProviders.idOf(provider)

  override suspend fun getItemsProvider(
    project: Project?,
    dataContext: DataContext
  ): SeItemsProvider? {
    val spec = SearchProviders.specOf(project, provider) ?: return null
    return project?.let { HostSearchItemsProvider(it, spec, id) }
  }
}

/** Each query goes to the app, and its results show in the order it gave; closing the search tells `chrome.omnibox`. */
internal class HostSearchItemsProvider(
  private val project: Project,
  private val spec: ProviderSpec,
  override val id: String
) : SeItemsProvider,
  HostExtension {
  private val input = OmniboxInput(project)

  override val displayName: String = SearchProviders.titleOf(spec)

  override suspend fun collectItems(
    parameters: SeParams,
    collector: SeItemsProvider.Collector
  ) {
    val pattern = parameters.inputQuery
    input.typed(pattern)
    val request = jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.QUERY to pattern.toJson())
    val answer = NodeQuery.request(project, LanguageKind.SEARCH.messageType, request)
    val hits = withTimeoutOrNull(TIMEOUT_MS) { SearchHit.parseAll(answer.await()) } ?: return
    // The first result weighs the most, so the list keeps the app's order
    hits.forEachIndexed { index, hit ->
      val isStillWanted = collector.put(HostSearchItem(hit, hits.size - index))
      if (!isStillWanted) {
        return
      }
    }
  }

  override suspend fun itemSelected(
    item: SeItem,
    modifiers: Int,
    searchText: String
  ): Boolean {
    val hit = (item as? HostSearchItem)?.hit ?: return false
    return withContext(Dispatchers.EDT) { open(hit.target) }
  }

  private fun open(target: SearchTarget): Boolean {
    when (target) {
      is SearchTarget.Suggestion -> {
        input.entered(target.content)
      }

      is SearchTarget.Page -> {
        BrowserUtil.browse(target.url)
      }

      is SearchTarget.Place -> {
        val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return false
        OpenFileDescriptor(project, file, target.start.coerceAtMost(file.length.toInt())).navigate(true)
      }
    }
    return true
  }

  override suspend fun canBeShownInFindResults(): Boolean = false

  override fun dispose() = input.close()
}

/** One result: its label, its detail in grey and its icon. */
internal class HostSearchItem(
  val hit: SearchHit,
  private val weight: Int
) : SeItem {
  override fun weight(): Int = weight

  override val rawObject: Any get() = hit

  override suspend fun presentation(): SeItemPresentation {
    val builder = SeBasicItemPresentationBuilder().withText(hit.label)
    hit.icon?.let(IconResolver::fromWire)?.let(builder::withIcon)
    hit.detail?.let(builder::withDescription)
    return builder.build()
  }
}
