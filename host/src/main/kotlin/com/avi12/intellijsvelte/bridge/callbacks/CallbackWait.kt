package com.avi12.intellijsvelte.bridge.callbacks

import com.avi12.intellijsvelte.bridge.session.BridgeSession
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project

private const val UI_LIMIT_MS = 2_000L
private const val BACKGROUND_LIMIT_MS = 30_000L

/**
 * Sends a callback to the app and waits for its answer on the calling thread, which runs the app's bridge calls made
 * meanwhile ([BridgeSession.invocations]).
 */
internal fun callbackAsk(
  project: Project,
  session: BridgeSession
) = CallbackAsk { data ->
  val invocation = session.invocations.open()
  val members = data + (Field.INVOCATION_ID to invocation.id.toJson())
  val asked = NodeQuery.request(project, MessageType.BRIDGE_CALLBACK, JsonObject(members))
  // Taken as the answer arrives: the app's release of its objects comes after it
  val answered = asked.thenApply { CallbackAnswer(it, session.handles.keeping(it)) }
  val isUiThread = ApplicationManager.getApplication().isDispatchThread
  val limit =
    if (isUiThread) {
      UI_LIMIT_MS
    } else {
      BACKGROUND_LIMIT_MS
    }
  invocation.await(answered, limit, ProgressManager::checkCanceled)
}
