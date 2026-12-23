package com.avi12.intellijsvelte.audio

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service

/**
 * Speakers and microphones of the machine the IDE runs on, as 16-bit PCM. Playing and capturing run on their own
 * daemon threads, so no request waits for a device once it has opened, and every line closes when the app ends.
 */
internal fun audioHandlers(context: IdeContext): Map<String, IdeHandler> {
  val sessionResources = context.project.service<SessionResources>()
  val outputs = context.state.keep { AudioOutputs().also { sessionResources.onEnd(it::closeAll) } }
  val inputs = context.state.keep { AudioInputs(context.send).also { sessionResources.onEnd(it::closeAll) } }
  val close: IdeHandler = { data ->
    val audioId = data.requireInt(Field.AUDIO_ID)
    outputs.close(audioId)
    inputs.close(audioId)
    JsonNull
  }
  return outputs.handlers() + inputs.handlers() + (MessageType.CLOSE_AUDIO to close)
}
