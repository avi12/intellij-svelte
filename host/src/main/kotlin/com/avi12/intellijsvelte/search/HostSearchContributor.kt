package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ide.BrowserUtil
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.progress.ProgressIndicator
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.ui.ColoredListCellRenderer
import com.intellij.ui.SimpleTextAttributes
import com.intellij.util.Processor
import javax.swing.JList
import javax.swing.ListCellRenderer

/**
 * The plugin's tab of Search Everywhere: each query goes to the app, and the results show in the order it gave.
 *
 * The platform's replacement of this interface is not public API yet, so this is the supported way to add a tab.
 */
internal class HostSearchContributor(
  override val project: Project,
  private val spec: ProviderSpec
) : OmniboxContributor() {
  private val title = spec.settings.member(Field.TITLE).stringOrNull() ?: spec.provider

  override fun getSearchProviderId(): String = "intellij-svelte.${spec.provider}.$title"

  override fun getGroupName(): String = title

  override fun getSortWeight(): Int = SORT_WEIGHT

  override fun showInFindResults(): Boolean = false

  override fun isShownInSeparateTab(): Boolean = true

  override fun isDumbAware(): Boolean = true

  override fun isEmptyPatternSupported(): Boolean = true

  /** On a background thread: waits for the app, and stops when the user types on. */
  override fun fetchElements(
    pattern: String,
    progressIndicator: ProgressIndicator,
    consumer: Processor<in Any>
  ) {
    input.typed(pattern)
    val request = jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.QUERY to pattern.toJson())
    val answer = NodeQuery.request(project, LanguageKind.SEARCH.messageType, request)
    val found = NodeQuery.await(answer.thenApply(SearchHit::parseAll), TIMEOUT_MS) ?: return
    progressIndicator.checkCanceled()
    found.all { consumer.process(it) }
  }

  override fun processSelectedItem(
    selected: Any,
    modifiers: Int,
    searchText: String
  ): Boolean {
    val hit = selected as? SearchHit ?: return false
    when (val target = hit.target) {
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

  override fun getElementsRenderer(): ListCellRenderer<in Any> =
    object : ColoredListCellRenderer<Any>() {
      override fun customizeCellRenderer(
        list: JList<out Any>,
        value: Any,
        index: Int,
        selected: Boolean,
        hasFocus: Boolean
      ) {
        val hit = value as? SearchHit ?: return
        icon = hit.icon?.let(IconResolver::fromWire)
        append(hit.label)
        hit.detail?.let { append("  $it", SimpleTextAttributes.GRAYED_ATTRIBUTES) }
      }
    }

  private companion object {
    /** After the IDE's own tabs. */
    const val SORT_WEIGHT = 900
    const val TIMEOUT_MS = 5000L
  }
}
