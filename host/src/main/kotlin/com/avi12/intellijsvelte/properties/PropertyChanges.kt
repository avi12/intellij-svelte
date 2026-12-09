package com.avi12.intellijsvelte.properties

import com.intellij.openapi.project.Project
import com.intellij.util.messages.Topic

/** A value of an IDE-wide store was written, by the app of [origin]; none when Settings Sync brought it. */
internal fun interface PropertyChanges {
  fun changed(
    origin: Project?,
    key: String,
    value: String
  )

  companion object {
    @JvmField
    @Topic.AppLevel
    val TOPIC: Topic<PropertyChanges> = Topic.create("intellij-svelte.properties", PropertyChanges::class.java)
  }
}
