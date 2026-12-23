package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.toJson
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class MessengerTest {
  private val sent = mutableListOf<Frame>()
  private val logged = mutableListOf<String>()

  private fun messenger(handler: RequestHandler): Messenger {
    val sendLine = { line: String -> sent += FrameCodec.decode(line) }
    return Messenger(sendLine, handler, logged::add)
  }

  @Test
  fun `holds requests until the handshake is done and answers at once`() {
    val messenger = messenger { _, reply -> reply.succeed(1.toJson()) }
    messenger.send("surfaceOpened", JsonNull)
    messenger.receive("""{"id":0,"type":"hello"}""")
    assertEquals(listOf<Frame>(ResponseFrame(0, 1.toJson())), sent)

    messenger.open { messenger.send("themeChanged", JsonNull) }
    messenger.send("event", JsonNull)
    val requests = sent.filterIsInstance<RequestFrame>()
    assertEquals(listOf("themeChanged", "surfaceOpened", "event"), requests.map { it.type })
    assertEquals(listOf(1, 0, 2), requests.map { it.id })
  }

  @Test
  fun `a handler that throws answers with the reason`() {
    val messenger = messenger { _, _ -> error("no editor") }
    messenger.receive("""{"id":7,"type":"readEditor"}""")
    assertEquals(listOf<Frame>(ResponseFrame(7, failure = Failure("no editor"))), sent)
  }

  @Test
  fun `an answer is sent once`() {
    val messenger =
      messenger { _, reply ->
        reply.succeed()
        reply.fail(Failure("late"))
      }
    messenger.receive("""{"id":1,"type":"notify"}""")
    assertEquals(listOf<Frame>(ResponseFrame(1)), sent)
  }

  @Test
  fun `routes by type and refuses an unknown one`() {
    val router = RequestRouter(mapOf("known" to RequestHandler { _, reply -> reply.succeed() }))
    val messenger = messenger(router)
    messenger.receive("""{"id":1,"type":"known"}""")
    messenger.receive("""{"id":2,"type":"other"}""")
    val refusal = ResponseFrame(2, failure = Failure("Unknown message type: other"))
    assertEquals(listOf<Frame>(ResponseFrame(1), refusal), sent)
  }

  @Test
  fun `requests go to the handlers it was given last, and a new type is known`() {
    var kept: Reply? = null
    val messenger = messenger { _, reply -> kept = reply }
    messenger.receive("""{"id":1,"type":"slow"}""")

    messenger.handleWith(RequestRouter(mapOf("new" to RequestHandler { _, reply -> reply.succeed(2.toJson()) })))
    messenger.receive("""{"id":2,"type":"new"}""")
    // What an old handler took it still answers
    kept?.succeed(1.toJson())

    assertEquals(listOf<Frame>(ResponseFrame(2, 2.toJson()), ResponseFrame(1, 1.toJson())), sent)
  }

  @Test
  fun `logs a bad line and an error answer without failing`() {
    val messenger = messenger { _, reply -> reply.succeed() }
    messenger.receive("garbage")
    messenger.receive("""{"id":3,"error":"refused"}""")
    assertEquals(2, logged.size)
    assertEquals(emptyList<Frame>(), sent)
  }
}
