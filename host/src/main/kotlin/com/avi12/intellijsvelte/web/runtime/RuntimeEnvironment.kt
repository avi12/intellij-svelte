package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.ownPluginDescriptor
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.runtime.RuntimeField
import com.intellij.openapi.application.PathManager
import com.intellij.openapi.util.text.StringUtil
import kotlinx.coroutines.CoroutineScope

private const val DEVELOPMENT_PROPERTY = "intellij.svelte.open"

/** What the app's process is started with, so `runtime.id` and `getManifest` answer without asking. */
internal object RuntimeEnvironment {
  /** Mirrors `PLUGIN_ENV` of `src/web-apis/runtime/plugin-info.ts`. */
  private const val PLUGIN = "INTELLIJ_SVELTE_PLUGIN"

  fun variables(scope: CoroutineScope): Map<String, String> {
    val plugin = ownPluginDescriptor(scope) ?: return emptyMap()
    val process = ProcessHandle.current()
    val ideStart =
      process
        .info()
        .startInstant()
        .map { it.toEpochMilli() }
        .orElse(0L)
    val info =
      jsonObject(
        Field.ID to plugin.pluginId.idString.toJson(),
        Field.NAME to plugin.name.orEmpty().toJson(),
        Field.VERSION to plugin.version.orEmpty().toJson(),
        Field.DESCRIPTION to
          StringUtil
            .removeHtmlTags(plugin.description.orEmpty())
            .trim()
            .toJson(),
        RuntimeField.VENDOR to plugin.vendor.orEmpty().toJson(),
        RuntimeField.IS_DEVELOPMENT to (DevProperties.valueOf(DEVELOPMENT_PROPERTY) != null).toJson(),
        RuntimeField.IDE_SESSION to "${process.pid()}-$ideStart".toJson(),
        RuntimeField.DATA_PATH to
          PathManager
            .getSystemDir()
            .resolve("intellij-svelte")
            .resolve(plugin.pluginId.idString)
            .toString()
            .toJson()
      )
    return mapOf(PLUGIN to JsonWriter.write(info))
  }
}
