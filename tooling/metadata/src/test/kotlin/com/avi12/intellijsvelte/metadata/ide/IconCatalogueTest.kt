package com.avi12.intellijsvelte.metadata.ide

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import org.objectweb.asm.ClassWriter
import org.objectweb.asm.Opcodes
import java.nio.file.Path
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.io.path.createDirectories
import kotlin.io.path.outputStream
import kotlin.io.path.writeText

class IconCatalogueTest {
  @TempDir
  lateinit var home: Path

  @Test
  fun `names the icon fields of the holders as code writes them, sorted`() {
    home.resolve("build.txt").writeText("XX-1.2.3")
    val jar = home.resolve("lib/app.jar")
    jar.parent.createDirectories()
    ZipOutputStream(jar.outputStream()).use { zip ->
      listOf(
        "com/intellij/icons/AllIcons" to holder("com/intellij/icons/AllIcons", listOf("Logo" to ICON)),
        "com/intellij/icons/AllIcons\$Actions" to
          holder("com/intellij/icons/AllIcons\$Actions", listOf("Copy" to ICON, "Name" to "Ljava/lang/String;")),
        "com/intellij/icons/ExpUiIcons" to holder("com/intellij/icons/ExpUiIcons", listOf("Hidden" to ICON), true),
        "demo/Other" to holder("demo/Other", listOf("Nope" to ICON))
      ).forEach { (name, bytes) ->
        zip.putNextEntry(ZipEntry("$name.class"))
        zip.write(bytes)
        zip.closeEntry()
      }
    }

    assertEquals(listOf("AllIcons.Actions.Copy", "AllIcons.Logo"), IconCatalogue.build(home))
  }

  private fun holder(
    name: String,
    fields: List<Pair<String, String>>,
    isInternal: Boolean = false
  ): ByteArray {
    val writer = ClassWriter(0)
    writer.visit(Opcodes.V17, Opcodes.ACC_PUBLIC, name, null, "java/lang/Object", null)
    if (isInternal) {
      writer.visitAnnotation("Lorg/jetbrains/annotations/ApiStatus\$Internal;", false).visitEnd()
    }
    for ((field, descriptor) in fields) {
      writer.visitField(CONSTANT, field, descriptor, null, null).visitEnd()
    }
    return writer.toByteArray()
  }

  private companion object {
    const val ICON = "Ljavax/swing/Icon;"
    const val CONSTANT = Opcodes.ACC_PUBLIC or Opcodes.ACC_STATIC or Opcodes.ACC_FINAL
  }
}
