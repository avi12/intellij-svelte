package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.exchange.DevProperties
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager

/** The exchange folder `intellij-svelte dev` names (HOTSWAP_PROPERTY of `src/pipeline/host-contract.ts`). */
internal const val HOTSWAP_PROPERTY = "intellij.svelte.hotswap"

/** Whether `dev` runs, and may swap classes into this IDE. */
internal val isDevelopmentRun: Boolean get() = DevProperties.valueOf(HOTSWAP_PROPERTY) != null

/** The class loader of this plugin, which also sees the platform and every plugin it depends on. */
internal val pluginLoader: ClassLoader get() = Contribution::class.java.classLoader

/** The projects the IDE has open now. */
internal fun openProjects(): List<Project> = ProjectManager.getInstance().openProjects.filterNot { it.isDisposed }
