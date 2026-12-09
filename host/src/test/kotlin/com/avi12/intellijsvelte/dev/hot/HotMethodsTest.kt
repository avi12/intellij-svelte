package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private fun java(
  name: String,
  body: String
): Pair<String, String> = "fixture.$name" to "package fixture;\n\n${body.trimIndent()}"

private fun counter(
  methods: String,
  described: String,
  fields: String = ""
) = mapOf(
  java(
    "Counter",
    """
    public class Counter {
      private int count;
      $fields

      public void bump() { count++; }

      public String describe() { return $described; }

      $methods
    }
    """
  )
)

private fun family(
  base: String,
  child: String
) = mapOf(
  java(
    "Base",
    """
    public class Base {
      protected int size = 4;

      protected String hidden() { return "inherited"; }

      public String name() { return "base"; }

      $base
    }
    """
  ),
  java(
    "Child",
    """
    public class Child extends Base {
      private int seen = 2;

      public void touch() { seen++; }

      $child
    }
    """
  ),
  java(
    "Caller",
    """
    public class Caller {
      public String ask(Base found) { return found.name(); }
    }
    """
  )
)

class HotMethodsTest {
  @TempDir
  lateinit var folder: Path

  private fun Any.call(name: String): Any? = javaClass.getMethod(name).invoke(this)

  private fun RedefinedJvm.make(name: String): Any = loadClass("fixture.$name").getConstructor().newInstance()

  private fun RedefinedJvm.ask(found: Any): Any? {
    val caller = make("Caller")
    return caller.javaClass.getMethod("ask", loadClass("fixture.Base")).invoke(caller, found)
  }

  @Test
  fun `methods added to a stateful class run on the objects that live`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(counter("", "\"\" + count"))
    val living = jvm.make("Counter")
    living.call("bump")

    val added =
      """
      private String twice(String text) { return text + text; }
      private static long wide(long first, double second) { return first + (long) second; }
      public int doubled() { return count * 2; }
      private boolean isEven(int left) { return left == 0 || !isOdd(left - 1); }
      private boolean isOdd(int left) { return left != 0 && isEven(left - 1); }
      """
    val said = jvm.take(counter(added, "twice(\"\" + count) + wide(3L, 4.0) + doubled() + isEven(count)"))

    assertEquals("", said)
    assertEquals("1172true", living.call("describe"))

    val changed = added.replace("return text + text", "return text + \"-\" + text")
    assertEquals("", jvm.take(counter(changed, "twice(\"\" + count) + wide(count, 1.0)")))
    assertEquals("1-12", living.call("describe"))
    assertEquals("", jvm.take(counter("", "\"\" + count")))
    assertEquals("1", living.call("describe"))
  }

  @Test
  fun `a new field may take its value from a new method`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(counter("", "\"\" + count"))
    val living = jvm.make("Counter")

    val methods = "private String made() { Runnable run = () -> count += 5; run.run(); return \"made\" + count; }"
    val said = jvm.take(counter(methods, "label + count", "private String label = made();"))

    assertEquals("", said)
    assertEquals("made55", living.call("describe"))
  }

  @Test
  fun `an added override takes over from the method it overrides`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(family("", ""))
    val living = jvm.make("Child")
    val base = jvm.make("Base")

    val said =
      jvm.take(family("", "@Override public String name() { return \"child \" + seen + \" of \" + super.name(); }"))

    assertEquals("", said)
    assertEquals("child 2 of base", jvm.ask(living))
    assertEquals("base", jvm.ask(base))
    assertEquals("", jvm.take(family("", "")))
    assertEquals("base", jvm.ask(living))
  }

  @Test
  fun `a new virtual method dispatches and reaches what its class inherits`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(family("", ""))
    val living = jvm.make("Child")
    val base = jvm.make("Base")

    val said =
      jvm.take(
        family(
          "public String kind() { return \"plain\"; }",
          """
          @Override public String kind() { return super.kind() + " " + hidden() + " " + size + seen; }
          @Override public String name() { return kind(); }
          """
        )
      )

    assertEquals("", said)
    assertEquals("plain inherited 42", jvm.ask(living))
    assertEquals("base", jvm.ask(base))
    assertEquals(true, jvm.verifyAll() > 3)
  }
}
