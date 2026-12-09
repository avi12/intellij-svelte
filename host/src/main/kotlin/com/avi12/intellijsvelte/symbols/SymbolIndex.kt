package com.avi12.intellijsvelte.symbols

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFileManager
import java.util.concurrent.CompletableFuture

/** Every name the symbols providers know, asked for again once a file changes. */
@Service(Service.Level.PROJECT)
internal class SymbolIndex(
  private val project: Project
) {
  private val cache = VersionCache<String, Stamp, List<GoToEntry>>(REMEMBERED)

  /** Waits for the app off the UI thread, giving up when the caller's progress is cancelled. */
  fun all(): List<GoToEntry> {
    val stamp = Stamp.of(project, LanguageKind.SYMBOLS, VirtualFileManager.getInstance().modificationCount)
    val asked = LanguageKind.SYMBOLS.active(project).map { ask(it, stamp) }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val deadline = System.currentTimeMillis() + TIMEOUT_MS
    return asked.flatMap { answer ->
      val remaining = (deadline - System.currentTimeMillis()).coerceAtLeast(0)
      NodeQuery.arrived(answer, isOnUiThread, remaining).orEmpty()
    }
  }

  private fun ask(
    spec: ProviderSpec,
    stamp: Stamp
  ): CompletableFuture<List<GoToEntry>> =
    cache.get(spec.provider, stamp) {
      val request = jsonObject(Field.PROVIDER to spec.provider.toJson())
      NodeQuery.request(project, LanguageKind.SYMBOLS.messageType, request).thenApply(GoToEntry::parseAll)
    }

  private companion object {
    const val REMEMBERED = 32
    const val TIMEOUT_MS = 5000L
  }
}
