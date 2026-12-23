package com.avi12.intellijsvelte.split

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.FrameCodec
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.ResponseFrame
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.function.Consumer

class SplitTest {
  private val commit = FrameCodec.encode(RequestFrame(1, MessageType.COMMIT))
  private val read = FrameCodec.encode(RequestFrame(2, MessageType.READ_DOCUMENT))

  @Test
  fun `screen requests and answers to the frontend go to it, the rest stays`() {
    assertTrue(SplitRouting.isForFrontend(commit))
    assertFalse(SplitRouting.isForFrontend(read))
    assertTrue(SplitRouting.isForFrontend(FrameCodec.encode(ResponseFrame(SplitRouting.FRONTEND_FIRST_ID))))
    assertFalse(SplitRouting.isForFrontend(FrameCodec.encode(ResponseFrame(0))))
  }

  @Test
  fun `the side with the screen says whether there is a browser, the side with the project the rest`() {
    fun isAskedOfFrontend(capability: String): Boolean {
      val question = jsonObject(Field.CAPABILITY to capability.toJson())
      return SplitRouting.isForFrontend(FrameCodec.encode(RequestFrame(3, MessageType.READ_CAPABILITY, question)))
    }
    assertTrue(isAskedOfFrontend(Capability.BROWSER))
    assertFalse(isAskedOfFrontend(Capability.INDEX))
    assertFalse(isAskedOfFrontend(Capability.TERMINAL))
  }

  @Test
  fun `only a process with one side's modules is that side`() {
    assertEquals(SplitSide.WHOLE, SplitSide.of(hasFrontend = true, hasBackend = true))
    assertEquals(SplitSide.WHOLE, SplitSide.of(hasFrontend = false, hasBackend = false))
    assertEquals(SplitSide.FRONTEND, SplitSide.of(hasFrontend = true, hasBackend = false))
    assertEquals(SplitSide.BACKEND, SplitSide.of(hasFrontend = false, hasBackend = true))
  }

  @Test
  fun `lines wait for the other side, and a restarted app is told to the frontend`() {
    val relay = SplitRelay(isBackend = true)
    val screen = mutableListOf<String>()
    val app = mutableListOf<String>()
    assertTrue(relay.fromApp(commit))
    val toApp = relay.connectFrontend(Consumer { screen += it })
    assertEquals(listOf(commit), screen)
    toApp.accept("early")
    relay.appStarted { app += it }
    assertEquals(listOf("early"), app)

    relay.appStopped()
    toApp.accept("for the dead one")
    relay.appStarted { app += it }
    assertEquals(listOf("early"), app)
    assertEquals(SplitRouting.restartedLine(), screen.last())
  }
}
