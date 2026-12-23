package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private fun source(
  name: String,
  body: String
): Pair<String, String> {
  val simple = name.substringAfterLast('.')
  return name to "package fixture;\npublic class $simple {\n$body\n}"
}

private fun callStatic(
  type: Class<*>,
  name: String
): Any? = type.getDeclaredMethod(name).also { it.isAccessible = true }.invoke(null)

/** The edits of a host that once held a class for a restart, applied to a JVM the way `dev` does. */
class HotLiveCasesTest {
  @Test
  fun `a delegate field of an object is renamed and read with the value the new one is given`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(
      mapOf(
        source(
          "fixture.Console",
          "private static final Object file\$delegate = \"a\"; public static String say() { return file\$delegate.toString(); }"
        )
      )
    )
    val console = jvm.loadClass("fixture.Console")
    assertEquals("a", callStatic(console, "say"))

    jvm.take(
      mapOf(
        source(
          "fixture.Console",
          "private static final Object exchange\$delegate = \"b\"; public static String say() { return exchange\$delegate.toString(); }"
        )
      )
    )

    assertEquals("b", callStatic(console, "say"))
    jvm.verifyAll()
  }

  @Test
  fun `the array of delegated properties is made again when the class gains one`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(
      mapOf(
        source(
          "fixture.Props",
          "private static final String[] \$\$delegatedProperties = {\"a\"}; public static String last() { return \$\$delegatedProperties[0]; }"
        )
      )
    )
    val props = jvm.loadClass("fixture.Props")
    assertEquals("a", callStatic(props, "last"))

    jvm.take(
      mapOf(
        source(
          "fixture.Props",
          "private static final String[] \$\$delegatedProperties = {\"a\", \"b\"}; public static String last() { return \$\$delegatedProperties[1]; }"
        )
      )
    )

    assertEquals("b", callStatic(props, "last"))
    jvm.verifyAll()
  }

  @Test
  fun `a method that becomes private keeps working for its callers`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    jvm.take(
      mapOf(
        source("fixture.Vis", "public static String f() { return \"x\"; } public static String g() { return f(); }")
      )
    )
    val vis = jvm.loadClass("fixture.Vis")
    assertEquals("x", callStatic(vis, "g"))

    jvm.take(
      mapOf(
        source("fixture.Vis", "private static String f() { return \"y\"; } public static String g() { return f(); }")
      )
    )

    assertEquals("y", callStatic(vis, "g"))
    jvm.verifyAll()
  }

  @Test
  fun `code that is gone from the build still reaches a method that now returns something else`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    val first =
      "public static String said = \"\"; public void say(String text) { said = \"old \" + text; } " +
        "public static void shout(String text) { said = \"old \" + text; } " +
        "private void whisper(String text) { said = \"old \" + text; } public Object name() { return \"old\"; }"
    // An answer the app waits for may be given by a lambda the new build no longer has
    val caller =
      "public static void run() { new Reply().say(\"a\"); } public static void loud() { Reply.shout(\"b\"); } " +
        "public static Object ask() { return new Reply().name(); }"
    jvm.take(mapOf(source("fixture.Reply", first), source("fixture.Gone", caller)))
    val reply = jvm.loadClass("fixture.Reply")
    val gone = jvm.loadClass("fixture.Gone")
    callStatic(gone, "run")

    val second =
      "public static String said = \"\"; public boolean say(String text) { said = \"new \" + text; return true; } " +
        "public static long shout(String text) { said = \"new \" + text; return 1L; } " +
        "public String name() { return \"new\"; }"
    jvm.take(mapOf(source("fixture.Reply", second)))

    val said = reply.getDeclaredField("said")
    callStatic(gone, "run")
    assertEquals("new a", said.get(null))
    callStatic(gone, "loud")
    assertEquals("new b", said.get(null))
    assertEquals("new", callStatic(gone, "ask"))
    jvm.verifyAll()
  }

  @Test
  fun `a table of a when that lost a mapping is made again and read from the new class`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    val before =
      mapOf(
        "fixture.T\$WhenMappings" to
          "package fixture;\npublic class T\$WhenMappings { public static final int[] \$EnumSwitchMapping\$0 = {1}; public static final int[] \$EnumSwitchMapping\$1 = {5}; }",
        source("fixture.User", "public static int read() { return T\$WhenMappings.\$EnumSwitchMapping\$1[0]; }")
      )
    jvm.take(before)
    val user = jvm.loadClass("fixture.User")
    assertEquals(5, callStatic(user, "read"))

    jvm.take(
      mapOf(
        "fixture.T\$WhenMappings" to
          "package fixture;\npublic class T\$WhenMappings { public static final int[] \$EnumSwitchMapping\$0 = {7}; }",
        source("fixture.User", "public static int read() { return T\$WhenMappings.\$EnumSwitchMapping\$0[0]; }")
      )
    )

    assertEquals(7, callStatic(user, "read"))
    jvm.verifyAll()
  }

  @Test
  fun `a batch the JVM refuses leaves every class as it was, and the one that was fine is not applied either`(
    @TempDir folder: Path
  ) {
    val jvm = RedefinedJvm(folder)
    val first =
      mapOf(
        source("fixture.Fine", "public static String f() { return \"old\"; }"),
        source("fixture.Reshaped", "public static String f() { return \"old\"; }")
      )
    jvm.take(first)
    val fine = jvm.loadClass("fixture.Fine")
    val reshaped = jvm.loadClass("fixture.Reshaped")

    val refused =
      jvm.redefineAsBuilt(
        mapOf(
          source("fixture.Fine", "public static String f() { return \"new\"; }"),
          source(
            "fixture.Reshaped",
            "public static String f() { return \"new\"; } public static String extra() { return \"\"; }"
          )
        )
      )

    assertNotNull(refused)
    assertEquals("old", callStatic(fine, "f"))
    assertEquals("old", callStatic(reshaped, "f"))
    jvm.verifyAll()
  }
}
