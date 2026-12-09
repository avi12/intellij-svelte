package com.avi12.intellijsvelte.properties

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.RoamingType
import com.intellij.openapi.components.SerializablePersistentStateComponent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.SettingsCategory
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage

// A component and its file are named across plugins: the build moves every host package name, this text included, into
// the plugin's own package (`src/pipeline/host/namespace.ts`), so each plugin gets its own.
private const val STORE = "com.avi12.intellijsvelte.sync"

/** What `chrome.storage.sync` keeps: strings Settings Sync carries to the user's other machines. */
@Service(Service.Level.APP)
@State(
  name = STORE,
  storages = [Storage("$STORE.xml", roamingType = RoamingType.DEFAULT)],
  category = SettingsCategory.PLUGINS
)
internal class RoamingProperties : SerializablePersistentStateComponent<RoamingProperties.Values>(Values()) {
  data class Values(
    @JvmField val entries: Map<String, String> = emptyMap()
  )

  fun valueOf(key: String): String? = state.entries[key]

  fun setValue(
    key: String,
    value: String
  ) {
    updateState { it.copy(entries = it.entries + (key to value)) }
  }

  // Settings Sync loads the state again when another machine's change arrives: every open project's app is told
  override fun loadState(state: Values) {
    super.loadState(state)
    val publisher = ApplicationManager.getApplication().messageBus.syncPublisher(PropertyChanges.TOPIC)
    state.entries.forEach { (key, value) -> publisher.changed(origin = null, key = key, value = value) }
  }
}
