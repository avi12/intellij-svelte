package com.avi12.intellijsvelte.dev.internal

import com.avi12.intellijsvelte.dev.register.UpdateSource
import com.intellij.openapi.extensions.PluginId
import com.intellij.openapi.updateSettings.impl.PluginUpdateSourceService

/**
 * Compiled only into a development run: a plugin loaded from disk has no recorded update source, and the IDE then
 * warns about it at each start. The Marketplace is the neutral answer: it holds no such plugin, so no update comes.
 * The source is kept in the IDE's `pluginUpdateSources.xml`, so the warning stops from the next start.
 */
internal class InternalUpdateSource : UpdateSource {
  override fun pin(pluginId: PluginId) {
    val service = PluginUpdateSourceService.getInstance()
    val isKnown = service.getPluginUpdateSourceId(pluginId) != null
    if (isKnown) {
      return
    }
    service.setPluginUpdateSourceId(pluginId, service.createMarketplacePluginUpdateSourceId())
  }
}
