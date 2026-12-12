package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val PART = "fixture.Part"
private const val USER = "fixture.User"

private fun part(constants: String): String =
  """
  package fixture;

  public enum Part {
    $constants;

    private final String wire;

    Part(String wire) {
      this.wire = wire;
    }

    public String wire() {
      return wire;
    }
  }
  """.trimIndent()

/** A class whose table is built the way Kotlin builds the one of a `when` over an enum. */
private fun user(
  cases: String,
  body: String
): String =
  """
  package fixture;

  public class User {
    static final class WhenMappings {
      static final int[] TABLE = new int[Part.values().length];

      static {
        $cases
      }
    }

    public static String describe() {
      StringBuilder text = new StringBuilder();
      for (Part part : Part.values()) {
        text.append(part.ordinal()).append(part.wire()).append(WhenMappings.TABLE[part.ordinal()]).append(' ');
      }
      $body
      return text.toString().trim();
    }
  }
  """.trimIndent()

private val before =
  mapOf(
    PART to part("""FILL("fill")"""),
    USER to user("WhenMappings.TABLE[Part.FILL.ordinal()] = 1;", "")
  )

private fun after(): Map<String, String> =
  mapOf(
    PART to part("""BEFORE("before"), FILL("fill"), AFTER("after")"""),
    USER to
      user(
        """
        WhenMappings.TABLE[Part.FILL.ordinal()] = 1;
        WhenMappings.TABLE[Part.AFTER.ordinal()] = 2;
        """,
        """text.append(Part.valueOf("AFTER") == Part.AFTER).append(' ').append(Part.BEFORE.wire());"""
      )
  )

class HotEnumTest {
  @Test
  fun `an enum that runs gains constants, which join after those that live`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(before)
    val describe = jvm.loadClass(USER).getMethod("describe")
    assertEquals("0fill1", describe.invoke(null))
    val living = jvm.loadClass(PART).enumConstants.single()

    assertEquals("", jvm.take(after()))

    assertEquals("0fill1 1before0 2after2 true before", describe.invoke(null))
    val joined = jvm.loadClass(PART).enumConstants
    assertEquals(3, joined.size)
    assertEquals(living, joined.first())
    jvm.verifyAll()

    assertEquals("", jvm.take(after() + (USER to user("", "text.append(Part.AFTER.ordinal());"))))

    assertEquals("0fill0 1before0 2after0 2", describe.invoke(null))
  }

  @Test
  fun `a JVM that starts with the rewritten enum has the constants in the order of the sources`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(before)
    assertEquals("", jvm.take(after()))

    val describe = jvm.loadClass(USER).getMethod("describe")

    assertEquals("0before0 1fill1 2after2 true before", describe.invoke(null))
    jvm.verifyAll()
  }
}
