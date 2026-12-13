package com.avi12.intellijsvelte.language.providers

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import java.util.concurrent.CompletableFuture

/** One question to one provider: who was asked, and what comes back. */
internal class Asked<Item>(
  val provider: String,
  val answer: CompletableFuture<List<Item>>
) {
  /** The answer when it has arrived without failing, else null; never waits. */
  val arrived: List<Item>?
    get() = answer.takeIf { it.isDone && !it.isCompletedExceptionally }?.getNow(null)
}

/** The answers of one language kind about the project's files, asked once per file, provider and document version. */
internal class ProviderAnswers<Item : Any>(
  private val project: Project,
  private val kind: LanguageKind,
  capacity: Int,
  private val parse: (JsonValue, Int) -> List<Item>
) {
  private val cache = VersionCache<ProviderKey, Stamp, List<Item>>(capacity)

  /**
   * Asks every provider that covers the file, unless it was asked for this version already; [onAsked] is told of
   * each question sent now. Never waits. Needs read access.
   */
  fun request(
    file: VirtualFile,
    document: Document,
    onAsked: (CompletableFuture<List<Item>>) -> Unit = {}
  ): List<Asked<Item>> =
    kind.covering(project, file.name).map { spec ->
      val stamp = Stamp.of(project, kind, document, spec.provider)
      val answer =
        cache.get(ProviderKey(file.path, spec.provider), stamp) {
          val snapshot = DocumentSnapshot.of(file, document)
          NodeQuery
            .ask(project, kind, spec, snapshot)
            .thenApply { parse(it, snapshot.text.length) }
            .also(onAsked)
        }
      Asked(spec.provider, answer)
    }

  /** What has arrived for this version; the rest is asked for, and a later call finds it. Needs read access. */
  fun known(
    file: VirtualFile,
    document: Document
  ): List<Item> = request(file, document).flatMap { it.arrived.orEmpty() }

  /**
   * What was asked for, waiting for the app up to [timeoutMs] in all and giving up when the caller's progress is
   * cancelled. Not for the UI thread.
   */
  fun await(
    asked: List<Asked<Item>>,
    timeoutMs: Long
  ): List<Item> {
    val deadline = System.currentTimeMillis() + timeoutMs
    return asked.flatMap { question ->
      NodeQuery.await(question.answer, (deadline - System.currentTimeMillis()).coerceAtLeast(0)).orEmpty()
    }
  }

  /**
   * The ranges of a pass that may run on any thread: off the UI thread it waits up to [timeoutMs], on it (or when
   * [canWait] is false) it takes what has arrived, and [onLate] runs for each answer that comes after.
   */
  fun forPass(
    file: VirtualFile,
    document: Document,
    canWait: Boolean,
    timeoutMs: Long,
    onLate: () -> Unit
  ): List<Item> {
    val asked = request(file, document)
    val items =
      if (canWait) {
        await(asked, timeoutMs)
      } else {
        asked.flatMap { it.arrived.orEmpty() }
      }
    asked.filterNot { it.answer.isDone }.forEach { it.answer.thenRun(onLate) }
    return items
  }
}
