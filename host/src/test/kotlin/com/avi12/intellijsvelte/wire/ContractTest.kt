package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.web.BadgeMessage
import com.avi12.intellijsvelte.wire.web.BookmarksMessage
import com.avi12.intellijsvelte.wire.web.CommandsMessage
import com.avi12.intellijsvelte.wire.web.DownloadsMessage
import com.avi12.intellijsvelte.wire.web.FilesMessage
import com.avi12.intellijsvelte.wire.web.MediaMessage
import com.avi12.intellijsvelte.wire.web.OffscreenMessage
import com.avi12.intellijsvelte.wire.web.PanelsMessage
import com.avi12.intellijsvelte.wire.web.PictureInPictureMessage
import com.avi12.intellijsvelte.wire.web.PrintingMessage
import com.avi12.intellijsvelte.wire.web.RuntimeMessage
import com.avi12.intellijsvelte.wire.web.ScreensMessage
import com.avi12.intellijsvelte.wire.web.TabsMessage
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.io.File

/** The fixture `bun run gen:contract` writes from the zod schemas: what the TypeScript side says the wire is. */
class ContractTest {
  private val contract: JsonValue = JsonReader(File(FIXTURE).readText()).readDocument()

  @Test
  fun `speaks the protocol version of the fixture`() {
    assertEquals(MessageType.PROTOCOL_VERSION, contract.member("protocolVersion").intOrNull())
  }

  @Test
  fun `names exactly the messages of the fixture`() {
    val named =
      NAME_HOLDERS
        .flatMap { it.declaredFields.toList() }
        .filter { it.type == String::class.java }
        .map { it.get(null) as String }
    val fixed = (contract.member("messages") as JsonObject).members.keys
    assertEquals(fixed.toSortedSet(), named.toSortedSet())
  }

  @Test
  fun `reads and writes each frame example as its line`() {
    val examples = contract.member("frame").member("examples").itemsOrEmpty()
    assertTrue(examples.isNotEmpty())
    for (example in examples) {
      val line = example.requireString("line")
      val frame = FrameCodec.decode(line)
      assertEquals(line, FrameCodec.encode(frame))
      assertEquals(example.member("frame").member("id").intOrNull(), frame.id)
      val expectedType = example.member("frame").member("type").stringOrNull()
      assertEquals(expectedType, (frame as? RequestFrame)?.type)
    }
  }

  @Test
  fun `reads the frame of the fixture as the line it writes`() {
    for (example in contract.member("frame").member("examples").itemsOrEmpty()) {
      val written = JsonWriter.write(example.member("frame"))
      assertEquals(FrameCodec.decode(example.requireString("line")), FrameCodec.decode(written))
    }
  }

  private companion object {
    // Gradle runs the tests in host/
    // A web area is a holder of its own: one added there has to be named here, or the fixture says it is missing
    val NAME_HOLDERS =
      listOf(
        MessageType::class.java,
        DownloadsMessage::class.java,
        TabsMessage::class.java,
        CommandsMessage::class.java,
        FilesMessage::class.java,
        BookmarksMessage::class.java,
        RuntimeMessage::class.java,
        MediaMessage::class.java,
        BadgeMessage::class.java,
        ScreensMessage::class.java,
        OffscreenMessage::class.java,
        PictureInPictureMessage::class.java,
        PrintingMessage::class.java,
        PanelsMessage::class.java
      )

    const val FIXTURE = "../src/protocol/contract/wire.schema.json"
  }
}
