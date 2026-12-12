package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val COUNTER = "fixture.Counter"
private const val MAKER = "fixture.Maker"
private const val CHILD = "fixture.Child"

private fun arguments(
  constructor: String,
  marker: String,
  with: String,
  without: String
): String {
  val hasMarker = marker in constructor
  return if (hasMarker) {
    with
  } else {
    without
  }
}

private fun counter(
  constructor: String,
  next: String
): Map<String, String> =
  mapOf(
    COUNTER to
      """
      package fixture;

      public class Counter {
        private long total;
        $constructor

        public long next() {
          $next
        }
      }
      """.trimIndent(),
    MAKER to
      """
      package fixture;

      public class Maker {
        public static Object make(int start) {
          return new Counter(${arguments(constructor, "step", "start, 10", "start")});
        }
      }
      """.trimIndent()
  )

private val FIRST = counter("public Counter(int start) { total = start; }", "return ++total;")
private val SECOND =
  counter(
    "private final int step; public Counter(int start, int step) { total = start; this.step = step; }",
    "total += step; return total;"
  )

private fun child(constructor: String): Map<String, String> =
  mapOf(
    "fixture.Base" to
      """
      package fixture;

      public class Base {
        protected final String label;

        public Base(String label) {
          this.label = label;
        }
      }
      """.trimIndent(),
    CHILD to
      """
      package fixture;

      public class Child extends Base {
        private final double scale;
        $constructor

        public String describe() {
          return label + ":" + scale;
        }
      }
      """.trimIndent(),
    MAKER to
      """
      package fixture;

      public class Maker {
        public static Object make(String text) {
          return new Child(${arguments(constructor, "long", "7L, text, 1.5", "text")});
        }
      }
      """.trimIndent()
  )

private val CHILD_FIRST = child("public Child(String text) { super(\"first \" + text); scale = 1.0; }")
private val CHILD_SECOND =
  child(
    "public Child(long number, String text, double scale) " +
      "{ super(\"second \" + text + number); this.scale = scale; }"
  )

private fun delegating(
  constructors: String,
  make: String
): Map<String, String> =
  mapOf(
    COUNTER to
      """
      package fixture;

      public class Counter {
        private long total;
        private int step;
        $constructors

        public long next() {
          return total += step;
        }
      }
      """.trimIndent(),
    MAKER to
      """
      package fixture;

      public class Maker {
        public static Object make(int start) {
          return $make;
        }
      }
      """.trimIndent()
  )

private val DELEGATING_FIRST =
  delegating(
    "public Counter(String start) { total = Long.parseLong(start); step = 1; }",
    "new Counter(\"\" + start)"
  )
private val DELEGATING_SECOND =
  delegating(
    "public Counter(int start, int step) { total = start; this.step = step; } public Counter(int start) { this(start, 5); }",
    "new Counter(start)"
  )

class HotConstructorsTest {
  @TempDir
  lateinit var folder: Path

  private fun RedefinedJvm.make(
    argument: Any,
    type: Class<*>
  ): Any = loadClass(MAKER).getMethod("make", type).invoke(null, argument)

  private fun Any.call(name: String): Any? = javaClass.getMethod(name).invoke(this)

  @Test
  fun `a constructor with another signature makes the objects that follow and leaves those that live`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.make(1, Int::class.java)
    assertEquals(2L, living.call("next"))

    val notes = jvm.take(SECOND)
    assertTrue("fixture.Counter start with null or zero in the new field step" in notes, notes)

    // The step an object that lived never had is the default of its type
    assertEquals(2L, living.call("next"))
    assertEquals(11L, jvm.make(1, Int::class.java).call("next"))
    jvm.verifyAll()
  }

  @Test
  fun `the arguments of the superclass constructor are computed from the new parameters`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(CHILD_FIRST)
    val living = jvm.make("a", String::class.java)
    assertEquals("first a:1.0", living.call("describe"))

    jvm.take(CHILD_SECOND)

    assertEquals("first a:1.0", living.call("describe"))
    assertEquals("second b7:1.5", jvm.make("b", String::class.java).call("describe"))
  }

  @Test
  fun `a new constructor that calls another new one makes the whole object`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(DELEGATING_FIRST)
    val living = jvm.make(1, Int::class.java)
    assertEquals(2L, living.call("next"))

    jvm.take(DELEGATING_SECOND)

    assertEquals(3L, living.call("next"))
    assertEquals(6L, jvm.make(1, Int::class.java).call("next"))
    jvm.verifyAll()
  }
}
