package com.avi12.intellijsvelte.ide

import com.intellij.openapi.Disposable
import com.intellij.openapi.project.Project
import kotlinx.coroutines.CoroutineScope

/**
 * What an area's handlers are made from: the project, how to tell the app something outside an answer, and the
 * life of the host (its scope for work off the wire, itself as the parent of listeners).
 */
internal class IdeContext(
  val project: Project,
  val send: HostSender,
  val scope: CoroutineScope,
  val parent: Disposable,
  /** Where an area makes what it holds beyond one call. */
  val state: HandlerState
)
