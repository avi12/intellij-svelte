package com.avi12.intellijsvelte.dev.resources

import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.projects.openProjects
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.diagnostic.logger
import com.intellij.openapi.project.Project

// The TextMate and LSP plugins are optional for the host, which a plugin without languages never needs: their public
// API is reached by name, through this plugin's class loader, which sees them when the IDE has them.

private const val TEXTMATE_SERVICE = "org.jetbrains.plugins.textmate.TextMateService"
private const val LSP_SERVER_MANAGER = "com.intellij.platform.lsp.api.LspServerManager"
private const val LSP_PROVIDER_POINT = "com.intellij.platform.lsp.serverSupportProvider"
private const val TEXTMATE_FOLDER = "textmate/"
private const val LSP_FOLDER = "lsp/"
private val log = logger<DevResources>()

private fun classNamed(name: String): Class<*>? = runCatching { Class.forName(name, true, pluginLoader) }.getOrNull()

/** Has TextMate read its grammars again, the ones of this plugin's languages among them. */
private fun reloadGrammars() {
  val service = classNamed(TEXTMATE_SERVICE) ?: return
  val instance = service.getMethod("getInstance").invoke(null)
  service.getMethod("reloadEnabledBundles").invoke(instance)
}

/** Restarts the language servers of this plugin's languages, in every open project, so they run the edited server. */
private fun restartLanguageServers(projects: List<Project>) {
  val manager = classNamed(LSP_SERVER_MANAGER) ?: return
  val point = ApplicationManager.getApplication().extensionArea.getExtensionPointIfRegistered<Any>(LSP_PROVIDER_POINT)
  val providers = point?.extensionList.orEmpty().filter { it.javaClass.classLoader === pluginLoader }
  for (project in projects) {
    val instance = manager.getMethod("getInstance", Project::class.java).invoke(null, project)
    for (provider in providers) {
      manager.getMethod("stopAndRestartIfNeeded", Class::class.java).invoke(instance, provider.javaClass)
    }
  }
}

/** After `dev` changed what languages ship in the app folder (`textmate/...`, `lsp/...`), puts it to use. */
internal fun reloadLanguages(appFiles: List<String>) {
  val isGrammarChanged = appFiles.any { it.startsWith(TEXTMATE_FOLDER) }
  val isServerChanged = appFiles.any { it.startsWith(LSP_FOLDER) }
  runCatching {
    if (isGrammarChanged) {
      reloadGrammars()
    }
    if (isServerChanged) {
      restartLanguageServers(openProjects())
    }
  }.onFailure { log.warn("The languages of the plugin did not reload", it) }
}
