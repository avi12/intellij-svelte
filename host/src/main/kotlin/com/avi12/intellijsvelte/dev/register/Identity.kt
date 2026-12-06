package com.avi12.intellijsvelte.dev.register

import com.intellij.openapi.extensions.PluginDescriptor

/**
 * Shows an edit of the plugin's name or version in the running IDE. The platform has no public API for it, so the class
 * that does it is compiled into development runs alone (`dev/internal`).
 */
internal interface Identity {
  /** A part left null keeps what the IDE shows. */
  fun show(
    plugin: PluginDescriptor,
    name: String?,
    version: String?
  )
}

internal val identity: Identity by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalIdentity")
    .getDeclaredConstructor()
    .newInstance() as Identity
}
