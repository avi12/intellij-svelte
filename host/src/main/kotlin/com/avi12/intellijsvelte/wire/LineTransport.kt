package com.avi12.intellijsvelte.wire

import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread

/**
 * Lines of UTF-8 text over a pair of streams. One thread reads, one thread writes from a queue, so [send] never
 * blocks its caller on a full pipe.
 */
internal class LineTransport(
  private val input: InputStream,
  private val output: OutputStream,
  private val onLine: (String) -> Unit
) {
  private val outgoing = LinkedBlockingQueue<String>()
  private val reader = thread(start = false, isDaemon = true, name = "intellij-svelte reader", block = ::readLines)
  private val writer = thread(start = false, isDaemon = true, name = "intellij-svelte writer", block = ::writeLines)

  fun start() {
    reader.start()
    writer.start()
  }

  fun send(line: String) {
    outgoing.put(line)
  }

  fun close() {
    writer.interrupt()
  }

  private fun readLines() {
    try {
      input.bufferedReader(Charsets.UTF_8).forEachLine(onLine)
    } catch (expectedWhenClosed: IOException) {
      return
    }
  }

  private fun writeLines() {
    val lines = output.bufferedWriter(Charsets.UTF_8)
    try {
      while (true) {
        lines.write(outgoing.take())
        lines.write(LINE_END)
        lines.flush()
      }
    } catch (expectedWhenClosed: IOException) {
      return
    } catch (expectedWhenClosed: InterruptedException) {
      return
    }
  }

  private companion object {
    const val LINE_END = "\n"
  }
}
