package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val WIDGET = "fixture.Widget"

private fun widget(
  fields: String,
  body: String,
  described: String
): Map<String, String> =
  mapOf(
    WIDGET to
      """
      package fixture;

      public class Widget {
        private int count = 1;
        private final String name;
        $fields

        public Widget(String name) {
          this.name = name;
          $body
        }

        public void bump() {
          count++;
        }

        private String greet() {
          return "hi " + name;
        }

        public String describe() {
          return $described;
        }
      }
      """.trimIndent()
  )

private val FIRST = widget("", "", "name + \":\" + count")

private val SECOND =
  widget(
    """
    private long total = 40L + 2;
    private double half = 0.5;
    private float third = 0.25f;
    private volatile boolean isShort;
    private final String shout;
    private final String greeting = greet();
    private final int[] sizes = new int[] {count > 0 ? 3 : 4, 5};
    private String unset;
    """,
    "isShort = name.length() < 5; shout = name.toUpperCase();",
    "String.join(\" \", name, \"\" + count, \"\" + total, \"\" + half, \"\" + third, \"\" + isShort, shout, " +
      "greeting, \"\" + sizes[0], \"\" + unset)"
  )

// As a run configuration is: copied by `Object.clone()`, then each copy edited on its own
private val CLONEABLE =
  mapOf(
    WIDGET to
      """
      package fixture;

      public class Widget implements Cloneable {
        private int count;

        public void bump() {
          count++;
        }

        public Object copy() throws CloneNotSupportedException {
          return clone();
        }

        public String describe() {
          return "" + count;
        }
      }
      """.trimIndent()
  )

class HotFieldsTest {
  @TempDir
  lateinit var folder: Path

  private fun Any.call(name: String): Any? = javaClass.getMethod(name).invoke(this)

  private fun RedefinedJvm.widget(name: String): Any =
    loadClass(WIDGET).getConstructor(String::class.java).newInstance(name)

  @Test
  fun `a clone has its own copy of the fields`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(CLONEABLE)
    val original = jvm.loadClass(WIDGET).getConstructor().newInstance()
    original.call("bump")
    val clone = requireNotNull(original.call("copy"))

    clone.call("bump")

    assertEquals("1", original.call("describe"))
    assertEquals("2", clone.call("describe"))
  }

  @Test
  fun `fields added to a class reach the objects that already live`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget("old")
    living.call("bump")

    val said = jvm.take(SECOND)

    assertEquals("", said)
    assertEquals("old 2 42 0.5 0.25 true OLD hi old 3 null", living.call("describe"))
    // A constructor runs a field's own initializer before its body, which sets the name
    assertEquals("newer 1 42 0.5 0.25 false NEWER hi null 3 null", jvm.widget("newer").call("describe"))
    assertTrue(jvm.verifyAll() > 1)
  }

  @Test
  fun `a removed and a retyped field swap too`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(widget("private String label = \"a\";", "", "label + count"))
    val living = jvm.widget("old")

    assertEquals("", jvm.take(widget("private long label = 7;", "", "\"\" + label + count")))
    assertEquals("71", living.call("describe"))
    assertEquals("", jvm.take(FIRST))
    assertEquals("old:1", living.call("describe"))
  }

  @Test
  fun `a static field is added, shared by every object and given its value on the first read`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget("old")

    val said =
      jvm.take(
        widget("private static String tag = \"a\" + 1; private static int hits = 4;", "hits++;", "name + tag + hits")
      )

    assertEquals("", said)
    assertEquals("olda14", living.call("describe"))
    assertEquals("newa15", jvm.widget("new").call("describe"))
    assertEquals("olda15", living.call("describe"))
    assertEquals("", jvm.take(FIRST))
    assertEquals("old:1", living.call("describe"))
  }

  @Test
  fun `a value set in a branch starts empty on the objects that live and says why`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget("old")

    val said = jvm.take(widget("private int size;", "if (name.isEmpty()) { size = 1; }", "name + size"))

    assertTrue("new field size, which is set in a branch" in said, said)
    assertEquals("old0", living.call("describe"))
  }
}
