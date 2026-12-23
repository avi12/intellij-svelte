package com.avi12.intellijsvelte.gate

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.ide.trustedProjects.TrustedProjects

/** Whether the project is trusted, and a word to the app when the user trusts it. */
internal fun IdeContext.trustHandlers(): Map<String, IdeHandler> {
  state.once("trust") { onTrustOf(project, parent) { send(MessageType.PROJECT_TRUSTED, JsonNull) } }
  return mapOf(MessageType.IS_PROJECT_TRUSTED to { _ -> JsonBoolean(TrustedProjects.isProjectTrusted(project)) })
}
