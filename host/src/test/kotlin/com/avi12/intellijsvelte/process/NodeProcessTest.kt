package com.avi12.intellijsvelte.process

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.wire.LineTransport
import com.avi12.intellijsvelte.wire.Messenger
import com.avi12.intellijsvelte.wire.RequestFrame
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assumptions.assumeTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import java.util.concurrent.CompletableFuture
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.TimeUnit
import kotlin.io.path.writeText

class NodeProcessTest {
  @Test
  fun `talks to a real Node process over its standard streams`(
    @TempDir directory: Path
  ) {
    assumeTrue(NodeLocator.locate(NodeLocator.systemLookup()) != null, "Node is not installed")
    val entry = directory.resolve("main.mjs")
    entry.writeText(APP)
    System.setProperty(NodeProcess.ENTRY_PROPERTY, entry.toString())
    val received = CopyOnWriteArrayList<RequestFrame>()
    val exitCode = CompletableFuture<Int>()
    try {
      val process = NodeProcess.start(null) {}
      process.onExit(exitCode::complete)
      var transport: LineTransport? = null
      val messenger =
        Messenger({ transport?.send(it) }, { request, reply ->
          received += request
          reply.succeed()
        }, {})
      messenger.send("surfaceOpened", JsonNull)
      transport = LineTransport(process.input, process.output, messenger::receive).also { it.start() }
      messenger.open {}

      assertEquals(EXIT_AFTER_ANSWER, exitCode.get(TIMEOUT_SECONDS, TimeUnit.SECONDS))
      assertEquals(listOf("hello"), received.map { it.type })
      assertEquals("booted \u05e9\u05dc\u05d5\u05dd", process.stderr.text())
    } finally {
      System.clearProperty(NodeProcess.ENTRY_PROPERTY)
    }
  }

  private companion object {
    const val EXIT_AFTER_ANSWER = 3
    const val TIMEOUT_SECONDS = 20L
    val APP =
      """
      import { createInterface } from "node:readline";
      console.error("booted \u05e9\u05dc\u05d5\u05dd");
      const seen = new Set();
      process.stdout.write(JSON.stringify({ id: 0, type: "hello", data: { version: 1 } }) + "\n");
      createInterface({ input: process.stdin }).on("line", line => {
        const frame = JSON.parse(line);
        seen.add(frame.type ?? "answer");
        if (seen.has("answer") && seen.has("surfaceOpened")) {
          process.exit($EXIT_AFTER_ANSWER);
        }
      });
      """.trimIndent()
  }
}
