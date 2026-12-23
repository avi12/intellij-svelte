package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.rpc.rpcId
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.project.Project
import com.intellij.platform.searchEverywhere.SeProviderId
import com.intellij.platform.searchEverywhere.SeSession
import com.intellij.platform.searchEverywhere.frontend.SeFilterEditor
import com.intellij.platform.searchEverywhere.frontend.SeTab
import com.intellij.platform.searchEverywhere.frontend.SeTabFactory
import com.intellij.platform.searchEverywhere.frontend.resultsProcessing.SeTabDelegate
import com.intellij.platform.searchEverywhere.frontend.tabs.SeDefaultTabBase
import kotlinx.coroutines.CoroutineScope

/** After the IDE's own tabs. */
private const val TAB_PRIORITY = 900

/**
 * The tab of one search entrypoint in Search Everywhere, showing the items of [HostSearchItemsProviderFactory] for the
 * same [provider]; a subclass the build writes per entrypoint names it, so a plugin may have several tabs.
 */
open class HostSearchTabFactory(
  private val provider: String
) : SeTabFactory,
  HostExtension {
  override val id: String get() = SearchProviders.idOf(provider)

  override suspend fun getTab(
    scope: CoroutineScope,
    project: Project?,
    session: SeSession,
    initEvent: AnActionEvent,
    registerShortcut: (AnAction) -> Unit
  ): SeTab? {
    val spec = SearchProviders.specOf(project, provider) ?: return null
    val name = SearchProviders.titleOf(spec)
    val delegate = SeTabDelegate(project, session, name, listOf(SeProviderId(id)), initEvent.dataContext.rpcId(), scope)
    return HostSearchTab(delegate, name, id)
  }
}

internal class HostSearchTab(
  delegate: SeTabDelegate,
  override val name: String,
  override val id: String
) : SeDefaultTabBase(delegate) {
  override val priority: Int get() = TAB_PRIORITY

  override suspend fun getFilterEditor(): SeFilterEditor? = null
}
