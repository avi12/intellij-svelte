package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonParseException
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class FrameCodecTest {
  @Test
  fun `a frame with a type is a request`() {
    val frame = FrameCodec.decode("""{"id":3,"type":"hello","data":{"version":1},"timestamp":12.5}""")
    assertEquals(RequestFrame(3, "hello", jsonObject("version" to 1.toJson()), 12.5), frame)
  }

  @Test
  fun `a request may leave out its data`() {
    assertEquals(RequestFrame(0, "readEditor", JsonNull, null), FrameCodec.decode("""{"id":0,"type":"readEditor"}"""))
  }

  @Test
  fun `a frame without a type is a response`() {
    assertEquals(ResponseFrame(4, "text".toJson(), null), FrameCodec.decode("""{"id":4,"response":"text"}"""))
    assertEquals(ResponseFrame(5, failure = Failure("boom")), FrameCodec.decode("""{"id":5,"error":"boom"}"""))
    assertEquals(ResponseFrame(6, JsonNull, null), FrameCodec.decode("""{"id":6,"response":null,"error":null}"""))
  }

  @Test
  fun `writes each kind on one line`() {
    assertEquals("""{"id":1,"type":"event","data":null}""", FrameCodec.encode(RequestFrame(1, "event")))
    assertEquals("""{"id":2,"response":null}""", FrameCodec.encode(ResponseFrame(2)))
    assertEquals("""{"id":2,"error":"a\nb"}""", FrameCodec.encode(ResponseFrame(2, failure = Failure("a\nb"))))
  }

  @Test
  fun `a failure names what the project lacks beside its text`() {
    val line = """{"id":6,"error":"no index","missing":"index"}"""
    val frame = ResponseFrame(6, failure = Failure("no index", Capability.INDEX))
    assertEquals(frame, FrameCodec.decode(line))
    assertEquals(line, FrameCodec.encode(frame))
  }

  @Test
  fun `round trips both kinds`() {
    val frames = listOf(RequestFrame(9, "commit", jsonObject("ops" to JsonNull), 1.0), ResponseFrame(9, 1.toJson()))
    for (frame in frames) {
      assertEquals(frame, FrameCodec.decode(FrameCodec.encode(frame)))
    }
  }

  @Test
  fun `rejects what is not a frame`() {
    assertThrows(FrameException::class.java) { FrameCodec.decode("[1]") }
    assertThrows(FrameException::class.java) { FrameCodec.decode("""{"type":"hello"}""") }
    assertThrows(FrameException::class.java) { FrameCodec.decode("""{"id":1.5,"type":"hello"}""") }
    assertThrows(JsonParseException::class.java) { FrameCodec.decode("not json") }
  }
}
