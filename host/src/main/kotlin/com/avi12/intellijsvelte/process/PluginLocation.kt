package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.dev.resources.DevResources
import com.intellij.openapi.application.PathManager
import java.nio.file.Path

/** The plugin's folder: this host's classes are in a jar in its `lib`, one level below it. */
internal fun pluginPath(): Path? =
  PathManager
    .getJarPathForClass(HostService::class.java)
    ?.let(Path::of)
    ?.parent
    ?.parent

/** The folder beside the jars the build fills (`app`): the bundle and the TextMate grammars. */
private const val APP_FOLDER = "app"

/**
 * The plugin's `app` folder; in a development run the host project's, which `intellij-svelte dev` keeps current, so a
 * grammar added or edited while the IDE runs is read from where the build just wrote it.
 */
internal fun appPath(): Path? = DevResources.hostProject?.resolve(APP_FOLDER) ?: pluginPath()?.resolve(APP_FOLDER)
