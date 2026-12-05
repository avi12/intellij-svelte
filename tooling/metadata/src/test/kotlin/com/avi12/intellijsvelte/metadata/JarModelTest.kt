package com.avi12.intellijsvelte.metadata

import com.avi12.intellijsvelte.metadata.model.ModelBuilder
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Files
import java.nio.file.Path
import java.util.jar.JarEntry
import java.util.jar.JarOutputStream
import javax.tools.ToolProvider

class JarModelTest {
  @TempDir
  lateinit var folder: Path

  @Test
  fun `a jar is typed by its public classes and their members`() {
    val source = folder.resolve("Counter.java")
    Files.writeString(source, "public class Counter { public int next() { return 1; } } class Hidden {}")
    val result = ToolProvider.getSystemJavaCompiler().run(null, null, null, "-d", folder.toString(), source.toString())
    assertEquals(0, result)
    val jar = folder.resolve("a.jar")
    JarOutputStream(Files.newOutputStream(jar)).use { stream ->
      for (name in listOf("Counter.class", "Hidden.class")) {
        stream.putNextEntry(JarEntry(name))
        Files.copy(folder.resolve(name), stream)
      }
    }

    val types = ModelBuilder.ofJars(listOf(jar)).types

    assertEquals(listOf("Counter"), types.map { it.name })
    assertEquals(listOf("<init>", "next"), types.single().members.map { it.name })
  }
}
