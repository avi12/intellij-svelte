package com.avi12.intellijsvelte.language

import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.editor.Document
import com.intellij.openapi.vfs.VirtualFile

/** The text of a file at one moment, copied so it can be sent off the thread that read it. */
internal class DocumentSnapshot(
  val path: String,
  val languageId: String,
  val text: String,
  val version: Long
) {
  /**
   * The document as the app's schema spells it, for [provider], with the caret or pointer [offset] when there is one
   * and the [extra] members a question has of its own.
   */
  fun toRequest(
    provider: String,
    offset: Int?,
    extra: Map<String, JsonValue> = emptyMap()
  ): JsonValue {
    val members =
      linkedMapOf(
        Field.PROVIDER to provider.toJson(),
        Field.PATH to path.toJson(),
        Field.LANGUAGE_ID to languageId.toJson(),
        Field.TEXT to text.toJson(),
        Field.VERSION to JsonNumber(version.toDouble())
      )
    offset?.let { members[Field.OFFSET] = it.toJson() }
    members.putAll(extra)
    return JsonObject(members)
  }

  companion object {
    /** Copies a document; needs read access. */
    fun of(
      file: VirtualFile,
      document: Document
    ): DocumentSnapshot =
      DocumentSnapshot(
        file.path,
        languageIdOf(file),
        document.immutableCharSequence.toString(),
        document.modificationStamp
      )
  }
}
