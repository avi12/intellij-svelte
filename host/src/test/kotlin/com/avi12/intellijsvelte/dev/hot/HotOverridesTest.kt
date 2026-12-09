package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

private const val WIDGET = "fixture.Widget"

private fun widget(overrides: String): Map<String, String> =
  mapOf(
    WIDGET to
      """
      package fixture;

      import com.avi12.intellijsvelte.dev.hot.PlatformBase;

      public class Widget extends PlatformBase {
        private int count = 1;

        public String describe() {
          return call() + count + shout(2);
        }

        $overrides
      }
      """.trimIndent()
  )

private val FIRST = widget("")
private val SECOND = widget("@Override public String label() { return \"widget\"; }")
private val THIRD =
  widget(
    "@Override public String label() { return \"w:\" + super.label(); } " +
      "@Override public String shout(int times) { return \"x\" + times + count; } " +
      "@Override public String toString() { return \"widget \" + count; }"
  )

class HotOverridesTest {
  @TempDir
  lateinit var folder: Path

  private fun RedefinedJvm.widget(): Any = loadClass(WIDGET).getConstructor().newInstance()

  private fun Any.use(): Any? = javaClass.getMethod("describe").invoke(this)

  /** What the swap leaves for the running host to read, from what the rewrite says. */
  private fun RedefinedJvm.settle(said: String) {
    val lines = said.lines().filter { it.startsWith("platform ") }.map { it.removePrefix("platform ") }
    assertEquals(emptyList<Pair<String, Boolean>>(), HotOverrides.apply(lines, this))
  }

  @Test
  fun `a method the platform calls, gained by a class, runs for the objects that live and the ones made later`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget()
    assertEquals("base!1basebase", living.use())

    val said = jvm.take(SECOND)
    assertTrue("platform fixture.Widget\tlabel" in said, said)
    jvm.settle(said)

    assertEquals("widget!1widgetwidget", living.use())
    assertEquals("widget!1widgetwidget", jvm.widget().use())
    // Another object of the platform's class is as it was
    assertEquals("base!", PlatformBase().call())
  }

  @Test
  fun `an override calls super, takes arguments and a later build takes the override away again`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(FIRST)
    val living = jvm.widget()
    jvm.settle(jvm.take(SECOND))

    jvm.settle(jvm.take(THIRD))
    assertEquals("w:base!1x21", living.use())
    assertEquals("widget 1", living.toString())

    jvm.settle(jvm.take(FIRST))
    assertEquals("base!1basebase", living.use())
  }
}
