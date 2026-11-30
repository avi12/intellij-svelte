package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.DocumentSnapshot
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.NodeQuery
import com.avi12.intellijsvelte.language.ProviderKey
import com.avi12.intellijsvelte.language.ProviderSpec
import com.avi12.intellijsvelte.language.Stamp
import com.avi12.intellijsvelte.language.VersionCache
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import java.util.concurrent.CompletableFuture

/** The links of the project's files as the app found them, kept per file, provider and document version. */
@Service(Service.Level.PROJECT)
internal class ReferenceLinks(
  private val project: Project
) {
  private val cache = VersionCache<ProviderKey, Stamp, List<ReferenceLink>>(REMEMBERED)

  /**
   * The links of a document if the app already answered for this version of it, else none for now: the question
   * is sent, and a later call finds the answer. Never waits, so it is safe wherever references are asked for.
   * Needs read access.
   */
  fun known(
    file: VirtualFile,
    document: Document
  ): List<ReferenceLink> {
    val specs = LanguageKind.REFERENCES.covering(project, file.name)
    val stamp = Stamp.of(project, LanguageKind.REFERENCES, document)
    return specs.flatMap { spec ->
      val key = ProviderKey(file.path, spec.provider)
      cache.peek(key, stamp) ?: emptyList<ReferenceLink>().also { ask(spec, key, stamp, file, document) }
    }
  }

  /** Asks every provider that covers the file, unless it was asked for this version already. Needs read access. */
  fun request(
    file: VirtualFile,
    document: Document
  ): List<CompletableFuture<List<ReferenceLink>>> {
    val stamp = Stamp.of(project, LanguageKind.REFERENCES, document)
    return LanguageKind.REFERENCES.covering(project, file.name).map { spec ->
      ask(spec, ProviderKey(file.path, spec.provider), stamp, file, document)
    }
  }

  /**
   * What was asked for, waiting for the app up to [timeoutMs] in all and giving up when the caller's progress is
   * cancelled. Not for the UI thread, and not inside a read action a write would have to wait for.
   */
  fun await(
    asked: List<CompletableFuture<List<ReferenceLink>>>,
    timeoutMs: Long
  ): List<ReferenceLink> {
    val deadline = System.currentTimeMillis() + timeoutMs
    return asked.flatMap { answer ->
      NodeQuery.await(answer, (deadline - System.currentTimeMillis()).coerceAtLeast(0)).orEmpty()
    }
  }

  private fun ask(
    spec: ProviderSpec,
    key: ProviderKey,
    stamp: Stamp,
    file: VirtualFile,
    document: Document
  ): CompletableFuture<List<ReferenceLink>> =
    cache.get(key, stamp) {
      val snapshot = DocumentSnapshot.of(file, document)
      NodeQuery
        .ask(project, LanguageKind.REFERENCES, spec, snapshot)
        .thenApply { ReferenceLink.parseAll(it, snapshot.text.length) }
    }

  private companion object {
    const val REMEMBERED = 2048
  }
}
