package com.avi12.intellijsvelte.dev.hot

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.lang.ref.WeakReference
import java.nio.file.Path

private const val SERVICE = "fixture.Service"
private const val WIRINGS = "fixture.wirings"
private const val COLLECT_ATTEMPTS = 20

/** Java that adds one mark to the system property [WIRINGS], which stands for a listener wired up. */
private const val WIRE = "System.setProperty(\"$WIRINGS\", System.getProperty(\"$WIRINGS\", \"\") + \"+\")"

/** A class with no field until a version declares one, whose constructor has jumps, a handler and `new`s after `super`. */
private fun service(
  members: String = "",
  statements: String = ""
): Map<String, String> =
  mapOf(
    SERVICE to
      """
      package fixture;

      public class Service {
        $members

        public Service() {
          super();
          StringBuilder name = new StringBuilder(Math.random() > 2 ? "some" : "none");
          for (int i = 0; i < 3; i++) {
            try {
              name.append(new StringBuilder(i > 1 ? "+" : "-"));
            } catch (RuntimeException failure) {
              throw failure;
            }
          }
          $statements
        }
      }
      """.trimIndent()
  )

private val BARE = service()
private val WIRED = service(statements = "$WIRE;")
private val WIRED_BY_A_FIELD = service(members = "private final String wiring = $WIRE;")
private val WIRED_BY_A_STATIC = service(members = "private static final String wiring = $WIRE;")

class HotInstancesTest {
  @TempDir
  lateinit var folder: Path

  private fun RedefinedJvm.service(): Any = loadClass(SERVICE).getConstructor().newInstance()

  private fun wirings(): Int = System.getProperty(WIRINGS, "").length

  @BeforeEach
  fun forgetWirings() {
    System.clearProperty(WIRINGS)
  }

  @Test
  fun `a statement a constructor gained runs at the wake on an object nothing uses, once`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(BARE)
    val living = jvm.service()

    assertEquals("", jvm.take(WIRED))
    assertEquals(0, wirings())
    jvm.wake()
    jvm.wake()

    assertEquals(1, wirings())
    assertTrue(jvm.verifyAll() > 1)
    assertEquals(SERVICE, living.javaClass.name)
  }

  @Test
  fun `an object made after the build is not run again by the wake`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(BARE)
    jvm.take(WIRED)
    val made = jvm.service()

    jvm.wake()

    assertEquals(1, wirings())
    assertEquals(SERVICE, made.javaClass.name)
  }

  @Test
  fun `the first value of a new field is made at the wake, once, and not again for a new object`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(BARE)
    val living = jvm.service()

    jvm.take(WIRED_BY_A_FIELD)
    val made = jvm.service()
    assertEquals(1, wirings())
    jvm.wake()
    jvm.wake()

    assertEquals(2, wirings())
    assertTrue(jvm.verifyAll() > 1)
    assertEquals(living.javaClass, made.javaClass)
  }

  @Test
  fun `a new static field gets its value at the wake`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(BARE)
    val living = jvm.service()

    jvm.take(WIRED_BY_A_STATIC)
    jvm.wake()
    jvm.wake()

    assertEquals(1, wirings())
    assertEquals(SERVICE, living.javaClass.name)
  }

  @Test
  fun `keeping track of an object does not keep it alive`() {
    val jvm = RedefinedJvm(folder)
    jvm.take(BARE)
    val watched = WeakReference(jvm.service())

    repeat(COLLECT_ATTEMPTS) { System.gc() }

    assertNull(watched.get())
  }
}
