package com.avi12.intellijsvelte.diagnostics

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.VersionCache
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.language.documents.Stamp
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project

/** The short name of the inspection a diagnostics provider is listed as. */
internal val ProviderSpec.shortName: String?
  get() = settings.member(Field.SHORT_NAME).stringOrNull()

/** What the editor's annotator and the batch inspection both ask the app with, answers kept per document version. */
@Service(Service.Level.PROJECT)
internal class DiagnosticsService(
  private val project: Project
) {
  private val cache = VersionCache<ProviderKey, Pair<Stamp, JsonObject>, List<Diagnostic>>(REMEMBERED)

  /**
   * Asks every provider at once, then waits for each up to [timeoutMs] in all; one that is late or failed has no
   * problems this time. Not for the UI thread: it waits, giving up when the caller's progress is cancelled.
   */
  fun diagnose(
    snapshot: DocumentSnapshot,
    specs: List<ProviderSpec>,
    timeoutMs: Long,
    options: Map<ProviderSpec, JsonObject>
  ): Map<ProviderSpec, List<Diagnostic>> {
    val stamp = Stamp.of(project, LanguageKind.DIAGNOSTICS, snapshot.version)
    val asked =
      specs.associateWith { spec ->
        val values = options[spec] ?: JsonObject(LinkedHashMap())
        cache.get(ProviderKey(snapshot.path, spec.provider), stamp to values) {
          val extras = mapOf(Field.OPTIONS to values)
          NodeQuery
            .request(project, MessageType.DIAGNOSE, snapshot.toRequest(spec.provider, null, extras))
            .thenApply { Diagnostic.parseAll(it, AskedDocument(snapshot.path, snapshot.text.length)) }
        }
      }
    val deadline = System.currentTimeMillis() + timeoutMs
    return asked.mapValues { (_, answer) ->
      NodeQuery.await(answer, (deadline - System.currentTimeMillis()).coerceAtLeast(0)).orEmpty()
    }
  }

  private companion object {
    const val REMEMBERED = 128
  }
}
