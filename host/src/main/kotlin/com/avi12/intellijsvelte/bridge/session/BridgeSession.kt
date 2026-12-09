package com.avi12.intellijsvelte.bridge.session

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.ide.SessionResources
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project

/**
 * What the bridge and the extension shims share with the app: the objects it holds by number, so a handle one of them
 * handed out is the same object to the other, and the calls of the platform it is answering.
 */
@Service(Service.Level.PROJECT)
internal class BridgeSession(
  project: Project
) {
  val handles = HandleTable()
  val invocations = Invocations()

  init {
    project.service<SessionResources>().onEnd(handles::clear)
  }
}
