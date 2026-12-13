package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson

/** What raised a problem of the app, by the names of the problem feed (`tooling/crates/problem-feed/src/schema.rs`). */
internal enum class DevProblemSource(
  val wireName: String,
  val title: String
) {
  APP("app", "The app failed in the IDE"),
  PROTOCOL("protocol", "The app and the host speak different protocol versions"),
  IDE_ERROR("ide-error", "The IDE logged an error of the plugin")
}

/**
 * In a development run, a failure of the app also goes to the problem feed coding agents read: `dev` relays this file
 * of the exchange folder (`tooling/crates/host-hot/src/session/app_problems.rs`).
 */
internal object DevProblems {
  private const val FILE = "problems.jsonl"

  fun raise(
    source: DevProblemSource,
    detail: String,
    title: String = source.title
  ) = append(
    jsonObject(
      "state" to "raised".toJson(),
      "source" to source.wireName.toJson(),
      "title" to title.toJson(),
      "detail" to detail.toJson()
    )
  )

  /** The app greeted the host: what failed before is gone. */
  fun recover() = append(jsonObject("state" to "recovered".toJson()))

  private fun append(line: JsonValue) = DevConsole.appendTo(FILE, JsonWriter.write(line))
}
