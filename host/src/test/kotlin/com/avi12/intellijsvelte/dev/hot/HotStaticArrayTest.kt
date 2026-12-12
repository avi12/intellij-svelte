package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val WRITER = "fixture.Writer"

/**
 * The class initializer Kotlin compiles a `vararg` call such as `mapOf(a to b, c to d)` of an `object` to: the array
 * waits in the first local, which is not `this` there, and the stack is empty between its elements.
 */
private const val TABLE =
  """
  private static final java.util.List<String> ESCAPES;

  static {
    String[] parts = new String[2];
    parts[0] = "a";
    parts[1] = "b";
    ESCAPES = java.util.List.of(parts);
  }
  """

private fun writer(
  table: String,
  body: String
): Map<String, String> =
  mapOf(
    WRITER to
      """
      package fixture;

      public class Writer {
        $table

        public static String write() {
          $body
        }
      }
      """.trimIndent()
  )

class HotStaticArrayTest {
  @Test
  fun `a table filled through a local array is made for a class that runs, and passes the verifier`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(writer("", "return \"none\";"))
    val write = jvm.loadClass(WRITER).getMethod("write")
    assertEquals("none", write.invoke(null))

    jvm.take(writer(TABLE, "return ESCAPES.toString();"))

    assertEquals("[a, b]", write.invoke(null))
    jvm.verifyAll()
  }
}
