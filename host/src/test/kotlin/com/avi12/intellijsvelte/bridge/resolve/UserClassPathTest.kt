package com.avi12.intellijsvelte.bridge.resolve

import com.avi12.intellijsvelte.bridge.BridgeFailure
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotSame
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.net.URLClassLoader
import java.nio.file.Files
import java.nio.file.Path
import java.util.jar.JarEntry
import java.util.jar.JarOutputStream
import javax.tools.ToolProvider

private const val CLASS_NAME = "Greeter"

class UserClassPathTest {
  @TempDir
  lateinit var folder: Path

  private val base = UserClassPathTest::class.java.classLoader
  private val manifest get() = folder.resolve("classpath.txt")

  /** A jar of one class whose `greet` answers [word], in a folder of its own as the build writes it. */
  private fun jar(word: String): Path {
    val out = Files.createDirectories(folder.resolve(word))
    val source = out.resolve("$CLASS_NAME.java")
    Files.writeString(source, "public class $CLASS_NAME { public static String greet() { return \"$word\"; } }")
    // An empty class path: javac would otherwise open every jar of the test's own
    val result =
      ToolProvider
        .getSystemJavaCompiler()
        .run(null, null, null, "-proc:none", "-cp", out.toString(), "-d", out.toString(), source.toString())
    assertEquals(0, result)
    val target = out.resolve("user-code.jar")
    JarOutputStream(Files.newOutputStream(target)).use { stream ->
      stream.putNextEntry(JarEntry("$CLASS_NAME.class"))
      Files.copy(out.resolve("$CLASS_NAME.class"), stream)
    }
    return target
  }

  private fun greeting(resolver: MemberResolver): Any? = resolver.classNamed(CLASS_NAME).getMethod("greet").invoke(null)

  @Test
  fun `a library is added, replaced and removed without a new plugin loader`() {
    val resolver = MemberResolver(UserClassPath(base, manifest)::loader)
    assertThrows(BridgeFailure::class.java) { resolver.classNamed(CLASS_NAME) }

    Files.writeString(manifest, "${jar("one")}\n")
    assertEquals("one", greeting(resolver))
    val first = resolver.classNamed(CLASS_NAME)
    assertSame(first, resolver.classNamed(CLASS_NAME))

    Files.writeString(manifest, "${jar("two")}\n")
    assertEquals("two", greeting(resolver))
    assertNotSame(first, resolver.classNamed(CLASS_NAME))

    Files.delete(manifest)
    assertThrows(BridgeFailure::class.java) { resolver.classNamed(CLASS_NAME) }
  }

  @Test
  fun `a built plugin loads from its own class loader`() {
    assertSame(base, UserClassPath(base, null).loader())
  }

  @Test
  fun `a dependency added after the host loaded is reached from the reloaded code`() {
    val dependencies = mutableListOf<ClassLoader>()
    val resolver = MemberResolver(UserClassPath(base, manifest) { dependencies }::loader)
    assertThrows(BridgeFailure::class.java) { resolver.classNamed(CLASS_NAME) }

    dependencies += URLClassLoader(arrayOf(jar("plugin").toUri().toURL()), null)

    assertEquals("plugin", greeting(resolver))
  }
}
