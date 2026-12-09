package com.avi12.intellijsvelte.split

import com.avi12.intellijsvelte.ide.HostSettings
import com.intellij.openapi.extensions.ExtensionPointName
import com.intellij.openapi.project.Project
import java.util.function.BiFunction
import java.util.function.Consumer

/** The key of `intellij-svelte.properties` with the plugin's id, set only for a plugin built with `splitMode`. */
private const val SETTING = "splitMode"

/**
 * The side modules have class loaders of their own and see none of these classes, so the two meet at extension points
 * of the plugin whose types are the JDK's.
 */
private fun <Type : Any> point(name: String): ExtensionPointName<Type>? =
  HostSettings.valueOf(SETTING)?.let { ExtensionPointName("$it.$name") }

internal fun splitSide(): SplitSide {
  val frontend = point<Any>("splitClient") ?: return SplitSide.WHOLE
  val backend = point<Any>("splitBackend") ?: return SplitSide.WHOLE
  return SplitSide.of(
    hasFrontend = frontend.extensionList.isNotEmpty(),
    hasBackend = backend.extensionList.isNotEmpty()
  )
}

/** The frontend's line to the app on the backend: [onLine] hears the app, and the result takes lines for it. */
internal fun connectToBackend(
  project: Project,
  onLine: Consumer<String>
): Consumer<String> {
  val clients =
    checkNotNull(point<BiFunction<Project, Consumer<String>, Consumer<String>>>("splitClient")) {
      "The plugin was not built with splitMode"
    }
  return clients.extensionList.first().apply(project, onLine)
}
