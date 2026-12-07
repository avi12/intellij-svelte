package com.avi12.intellijsvelte.indexes

import com.avi12.intellijsvelte.ide.HostSettings

/** The key of `intellij-svelte.properties` (INDEXES_PROPERTY of `src/pipeline/kinds/navigation/file-index.ts`). */
private const val PROPERTY = "indexes"

internal object IndexSettings {
  val definitions: List<IndexDefinition> by HostSettings.derived {
    readIndexDefinitions(HostSettings.valueOf(PROPERTY))
  }
}
