package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.dev.exchange.DevAppState
import com.avi12.intellijsvelte.dev.exchange.DevAppStates
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project

/**
 * Whether an app is lost to its host after code was swapped into the IDE: it failed and nothing starts it, or it greeted
 * the host of another version, whose messages this one no longer speaks. [greetedVersion] is null before it greeted.
 */
internal fun isAppLost(
  isFailing: Boolean,
  greetedVersion: Int?,
  hostVersion: Int
): Boolean {
  val isOfAnotherHost = greetedVersion != null && greetedVersion != hostVersion
  return isFailing || isOfAnotherHost
}

/** Whether the app of [project] got through to its host; a development run's status tells of it. */
internal class AppPresence(
  private val project: Project
) {
  @Volatile
  private var greetedVersion: Int? = null

  fun starting() {
    greetedVersion = null
    service<DevAppStates>().report(project, DevAppState.STARTING)
  }

  fun greeted() {
    val version = MessageType.PROTOCOL_VERSION
    greetedVersion = version
    service<DevAppStates>().report(project, DevAppState.RUNNING, version)
  }

  fun failed(reason: String) = service<DevAppStates>().report(project, DevAppState.FAILED, greetedVersion, reason)

  fun ended() = service<DevAppStates>().forget(project)

  fun isLost(isFailing: Boolean): Boolean = isAppLost(isFailing, greetedVersion, MessageType.PROTOCOL_VERSION)
}
