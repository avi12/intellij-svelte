package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project

/** How the app of a project is doing, by the names of the status (`tooling/crates/problem-feed/src/apps.rs`). */
internal enum class DevAppState(
  val wireName: String
) {
  STARTING("starting"),
  RUNNING("running"),
  FAILED("failed")
}

/**
 * In a development run, how the app of each open project is doing as its host sees it, in a file of the exchange folder
 * `dev` reads into its status: that a swap went well says nothing of an app that never got through to the new host.
 */
@Service(Service.Level.APP)
internal class DevAppStates {
  private val states = LinkedHashMap<String, JsonValue>()

  @Synchronized
  fun report(
    project: Project,
    state: DevAppState,
    protocol: Int? = null,
    reason: String? = null
  ) {
    states[project.locationHash] =
      jsonObject(
        "project" to project.name.toJson(),
        "state" to state.wireName.toJson(),
        "protocol" to (protocol?.toString()?.toJson() ?: JsonNull),
        "reason" to (reason?.toJson() ?: JsonNull)
      )
    write()
  }

  @Synchronized
  fun forget(project: Project) {
    states.remove(project.locationHash)
    write()
  }

  private fun write() = DevConsole.replace(FILE, JsonWriter.write(JsonArray(states.values.toList())))

  private companion object {
    const val FILE = "apps.json"
  }
}
