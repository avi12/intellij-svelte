package com.avi12.intellijsvelte.dev.register

import com.intellij.openapi.extensions.PluginId

/**
 * Tells the IDE where a plugin that `dev` installed from disk takes its updates from, so the updater does not warn
 * "Unable to identify where it was installed from". The platform has no public API for it, so the class that does it
 * is compiled into development runs alone (`dev/internal`).
 */
internal interface UpdateSource {
  /** Records the Marketplace as the source of [pluginId] unless the IDE already knows one; a no-op where the IDE lacks the feature. */
  fun pin(pluginId: PluginId)
}

internal val updateSource: UpdateSource by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalUpdateSource")
    .getDeclaredConstructor()
    .newInstance() as UpdateSource
}
