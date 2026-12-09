package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.intellij.openapi.Disposable
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project

/**
 * Registers an extension point the plugin declares. The platform does so only through internal API, so the class that
 * does is compiled into development runs alone (`dev/internal`, see `build.gradle.kts`).
 */
internal interface OwnPoints {
  fun register(
    contribution: Contribution,
    plugin: PluginDescriptor,
    parent: Disposable,
    projects: List<Project>
  )
}

internal val ownPoints: OwnPoints by lazy {
  Class
    .forName("com.avi12.intellijsvelte.dev.internal.InternalOwnPoints")
    .getDeclaredConstructor()
    .newInstance() as OwnPoints
}
