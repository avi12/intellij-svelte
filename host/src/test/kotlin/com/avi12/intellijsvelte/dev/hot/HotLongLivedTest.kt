package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val WAIT_MILLISECONDS = 5_000L
private const val POLL_MILLISECONDS = 10L

/**
 * The shape of `AudioOutputLine`: an open line (here a socket pair, which a test can open with no sound device) that a
 * feeder thread of the class writes to in a loop, and a reader on the far end.
 */
private fun feeder(
  tag: String,
  extra: String
) = mapOf(
  "fixture.Feeder" to
    """
    package fixture;
    public class Feeder {
      private static java.net.Socket client;
      private static java.net.Socket server;
      private static final java.util.List<String> got = java.util.Collections.synchronizedList(new java.util.ArrayList<>());
      private static volatile boolean running = true;
      $extra
      static String tag() { return "$tag"; }
      public static void start() throws Exception {
        java.net.ServerSocket listen = new java.net.ServerSocket(0);
        client = new java.net.Socket("127.0.0.1", listen.getLocalPort());
        server = listen.accept();
        listen.close();
        Thread feeding = new Thread(() -> {
          try {
            while (running) { client.getOutputStream().write((tag() + "\n").getBytes()); Thread.sleep(5); }
          } catch (Exception ignored) { }
        });
        feeding.setDaemon(true);
        feeding.start();
        Thread reading = new Thread(() -> {
          try {
            java.io.BufferedReader in = new java.io.BufferedReader(new java.io.InputStreamReader(server.getInputStream()));
            String line;
            while ((line = in.readLine()) != null) { got.add(line); }
          } catch (Exception ignored) { }
        });
        reading.setDaemon(true);
        reading.start();
      }
      public static String last() { synchronized (got) { return got.isEmpty() ? "" : got.get(got.size() - 1); } }
      public static boolean isOpen() { return !client.isClosed() && !server.isClosed(); }
      public static void stop() throws Exception { running = false; client.close(); server.close(); }
    }
    """.trimIndent()
)

private fun call(
  type: Class<*>,
  name: String
): Any? = type.getDeclaredMethod(name).also { it.isAccessible = true }.invoke(null)

private fun awaitLast(
  type: Class<*>,
  wanted: String
): Boolean {
  val deadline = System.currentTimeMillis() + WAIT_MILLISECONDS
  return generateSequence { System.currentTimeMillis() }
    .takeWhile { it < deadline }
    .onEach { Thread.sleep(POLL_MILLISECONDS) }
    .any { call(type, "last") == wanted }
}

/** A line or connection a class holds open, and the thread that feeds it, go on across a swap of the class. */
class HotLongLivedTest {
  @Test
  fun `a feeder thread and its open line keep running across a swap and run the new code`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(feeder("old", ""))
    val type = jvm.loadClass("fixture.Feeder")
    call(type, "start")
    assertTrue(awaitLast(type, "old"))

    jvm.take(feeder("new", "private static int edits = 1;"))

    try {
      assertTrue(awaitLast(type, "new"), "the feeder did not go on into the new code")
      assertEquals(true, call(type, "isOpen"))
      jvm.verifyAll()
    } finally {
      call(type, "stop")
    }
  }
}
