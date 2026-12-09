package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val WIDGET = "fixture.Widget"

private fun widget(statements: String): Map<String, String> =
  mapOf(
    WIDGET to
      """
      package fixture;

      import java.util.List;

      public class Widget {
        private final List<String> log;
        private int count = 1;

        public Widget(List<String> log) {
          this.log = log;
          $statements
        }

        public void bump() {
          count++;
        }

        public String describe() {
          return "count=" + count;
        }
      }
      """.trimIndent()
  )

private val FIRST = widget("")
private val SECOND = widget("this.log.add(\"made\");")
private val THIRD = widget("this.log.add(\"made\"); this.log.add(\"again\");")

class HotGroupsTest {
  @TempDir
  lateinit var folder: Path

  private fun RedefinedJvm.widget(log: MutableList<String>): Any =
    loadClass(WIDGET).getConstructor(List::class.java).newInstance(log)

  private fun Any.use(): Any? = javaClass.getMethod("describe").invoke(this)

  @Test
  fun `a statement a constructor gained runs once on an object that lives`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val oldLog = mutableListOf<String>()
    val living = jvm.widget(oldLog)
    living.use()

    assertEquals("", jvm.take(SECOND))
    assertEquals(emptyList<String>(), oldLog)

    living.use()
    living.use()
    assertEquals(listOf("made"), oldLog)
  }

  @Test
  fun `an object made after the build ran it once, in the constructor`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget(mutableListOf())
    living.use()
    jvm.take(SECOND)

    val newLog = mutableListOf<String>()
    val made = jvm.widget(newLog)

    assertEquals(listOf("made"), newLog)
    made.use()
    made.use()
    assertEquals(listOf("made"), newLog)
  }

  @Test
  fun `the next statement runs on the objects of both kinds, and a clone of one keeps what it ran`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val oldLog = mutableListOf<String>()
    val living = jvm.widget(oldLog)
    living.use()
    jvm.take(SECOND)
    living.use()
    val middleLog = mutableListOf<String>()
    val middle = jvm.widget(middleLog)

    assertEquals("", jvm.take(THIRD))
    living.use()
    middle.use()
    middle.use()
    val newLog = mutableListOf<String>()
    jvm.widget(newLog).use()

    assertEquals(listOf("made", "again"), oldLog)
    assertEquals(listOf("made", "again"), middleLog)
    assertEquals(listOf("made", "again"), newLog)
    assertTrue(jvm.verifyAll() > 1)
  }
}
