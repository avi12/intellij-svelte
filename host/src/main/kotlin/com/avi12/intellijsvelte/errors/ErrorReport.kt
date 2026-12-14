package com.avi12.intellijsvelte.errors

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** One error the user reports, as the app's `submit` is given it. */
internal data class ErrorReport(
  val message: String,
  val stack: String,
  val comment: String,
  val pluginVersion: String,
  val ideVersion: String
) {
  fun toRequest(): JsonValue =
    jsonObject(
      Field.MESSAGE to message.toJson(),
      Field.STACK to stack.toJson(),
      Field.COMMENT to comment.toJson(),
      Field.PLUGIN_VERSION to pluginVersion.toJson(),
      Field.IDE_VERSION to ideVersion.toJson()
    )
}

/** Where a report went, as `submit` returned it: a page to link to and a line to show, either may be missing. */
internal data class SubmittedReport(
  val url: String?,
  val message: String?
) {
  companion object {
    fun of(answer: JsonValue): SubmittedReport =
      SubmittedReport(answer.member(Field.URL).stringOrNull(), answer.member(Field.MESSAGE).stringOrNull())
  }
}

/** The report button's text and the notice under it, from the plugin's `error-reporter.ts`. */
internal data class ReporterSettings(
  val title: String?,
  val privacyNotice: String?
) {
  companion object {
    fun parse(json: String?): ReporterSettings {
      val value = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() }
      return ReporterSettings(
        value?.member(Field.TITLE)?.stringOrNull(),
        value?.member(Field.PRIVACY_NOTICE)?.stringOrNull()
      )
    }
  }
}
