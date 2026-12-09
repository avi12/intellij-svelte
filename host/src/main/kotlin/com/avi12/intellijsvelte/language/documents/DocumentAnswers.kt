package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import java.util.concurrent.CompletableFuture

/** What one provider answered about a document. */
internal class ProviderAnswer<Item>(
  val spec: ProviderSpec,
  val items: List<Item>
)

/** The answers of one kind about documents, asked once per file, provider and document version. */
internal class DocumentAnswers<Item>(
  private val project: Project,
  private val kind: LanguageKind,
  private val parse: (JsonValue, Int) -> List<Item>
) {
  private val cache = VersionCache<ProviderKey, Stamp, List<Item>>(REMEMBERED)

  /**
   * What each provider that covers the file says about it. Needs read access. Off the UI thread it waits for the
   * app, giving up when the caller's progress is cancelled; on it, it only looks at what has arrived.
   */
  fun of(
    file: VirtualFile,
    document: Document
  ): List<ProviderAnswer<Item>> {
    val specs = kind.covering(project, file.name)
    if (specs.isEmpty()) {
      return emptyList()
    }
    val stamp = Stamp.of(project, kind, document)
    val asked = specs.map { it to ask(it, stamp, file, document) }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val deadline = System.currentTimeMillis() + TIMEOUT_MS
    return asked.map { (spec, answer) ->
      val remaining = (deadline - System.currentTimeMillis()).coerceAtLeast(0)
      val items = NodeQuery.arrived(answer, isOnUiThread, remaining)
      ProviderAnswer(spec, items.orEmpty())
    }
  }

  private fun ask(
    spec: ProviderSpec,
    stamp: Stamp,
    file: VirtualFile,
    document: Document
  ): CompletableFuture<List<Item>> =
    cache.get(ProviderKey(file.path, spec.provider), stamp) {
      val snapshot = DocumentSnapshot.of(file, document)
      NodeQuery.ask(project, kind, spec, snapshot).thenApply { parse(it, snapshot.text.length) }
    }

  private companion object {
    const val REMEMBERED = 256
    const val TIMEOUT_MS = 2000L
  }
}
