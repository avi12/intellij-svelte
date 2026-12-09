package com.avi12.intellijsvelte.dev.register.registrars

import com.intellij.openapi.Disposable
import com.intellij.openapi.extensions.ExtensionPoint
import com.intellij.openapi.extensions.PluginDescriptor

/** One extension of an interface point as the descriptor names it. */
internal data class NamedExtension(
  val implementation: String,
  val id: String,
  val order: String?
)

/**
 * Registers an extension under the `id` of its element, which the platform matches it by (a status bar widget is not
 * shown without it). `registerExtension` takes no id, so this is internal API, compiled into development runs alone.
 */
internal interface NamedExtensions {
  /** @return The instance registered, taken back with [parent]. */
  fun register(
    point: ExtensionPoint<Any>,
    extension: NamedExtension,
    plugin: PluginDescriptor,
    parent: Disposable
  ): Any?
}

internal val namedExtensions: NamedExtensions by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalNamedExtensions")
    .getDeclaredConstructor()
    .newInstance() as NamedExtensions
}
