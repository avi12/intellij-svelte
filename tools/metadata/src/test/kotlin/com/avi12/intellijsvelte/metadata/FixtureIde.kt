package com.avi12.intellijsvelte.metadata

import org.objectweb.asm.ClassWriter
import org.objectweb.asm.Opcodes
import java.nio.file.Path
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.io.path.createDirectories
import kotlin.io.path.outputStream
import kotlin.io.path.writeText

/** Builds a small IDE folder: jars with descriptors and classes written here, so nothing real is needed. */
internal object FixtureIde {
  const val BUILD = "XX-1.2.3"
  private const val CLASS_VERSION = Opcodes.V17
  private const val OBJECT = "java/lang/Object"
  private const val PUBLIC_ABSTRACT = Opcodes.ACC_PUBLIC or Opcodes.ACC_ABSTRACT
  private const val ENUM_CONSTANT = Opcodes.ACC_PUBLIC or Opcodes.ACC_STATIC or Opcodes.ACC_FINAL or Opcodes.ACC_ENUM
  private const val CONSTANT = Opcodes.ACC_PUBLIC or Opcodes.ACC_STATIC or Opcodes.ACC_FINAL

  fun create(home: Path) {
    home.resolve("build.txt").writeText(BUILD)
    jar(
      home.resolve("lib/app.jar"),
      mapOf(
        "META-INF/plugin.xml" to PLATFORM_XML.toByteArray(),
        "idea/Included.xml" to INCLUDED_XML.toByteArray(),
        "demo/Greeter.class" to greeter(),
        "demo/Base.class" to emptyClass("demo/Base", PUBLIC_ABSTRACT),
        "demo/Tone.class" to tone(),
        "demo/NoteBean.class" to noteBean(),
        "demo/RunnerBean.class" to runnerBean(),
        "demo/Listener.class" to emptyClass("demo/Listener", PUBLIC_ABSTRACT or Opcodes.ACC_INTERFACE),
        "demo/Topics.class" to topics()
      )
    )
    jar(home.resolve("plugins/extra/lib/modules/extra.jar"), mapOf("META-INF/plugin.xml" to PLUGIN_XML.toByteArray()))
  }

  private fun jar(
    path: Path,
    entries: Map<String, ByteArray>
  ) {
    path.parent.createDirectories()
    ZipOutputStream(path.outputStream()).use { zip ->
      for ((name, bytes) in entries) {
        zip.putNextEntry(ZipEntry(name))
        zip.write(bytes)
        zip.closeEntry()
      }
    }
  }

  private fun writer(
    name: String,
    access: Int,
    superName: String = OBJECT
  ): ClassWriter {
    val writer = ClassWriter(0)
    writer.visit(CLASS_VERSION, access, name, null, superName, null)
    return writer
  }

  private fun emptyClass(
    name: String,
    access: Int
  ): ByteArray = writer(name, access).toByteArray()

  private fun greeter(): ByteArray {
    val writer = writer("demo/Greeter", PUBLIC_ABSTRACT or Opcodes.ACC_INTERFACE)
    writer.visitAnnotation("Lorg/jetbrains/annotations/ApiStatus\$Experimental;", false).visitEnd()
    writer.visitAnnotation("Lkotlin/Metadata;", true).visitEnd()
    val greet = writer.visitMethod(PUBLIC_ABSTRACT, "greet", "(Ljava/lang/String;I)Ldemo/Base;", null, null)
    greet.visitParameter("name", 0)
    greet.visitParameter("times", 0)
    greet.visitAnnotation("Lorg/jetbrains/annotations/Nullable;", false).visitEnd()
    greet.visitParameterAnnotation(0, "Lorg/jetbrains/annotations/NotNull;", false).visitEnd()
    greet.visitEnd()
    val wait = "(Lkotlin/coroutines/Continuation;)Ljava/lang/Object;"
    writer.visitMethod(PUBLIC_ABSTRACT, "wait", wait, null, null).visitEnd()
    writer.visitMethod(Opcodes.ACC_PRIVATE, "hidden", "()V", null, null).visitEnd()
    return writer.toByteArray()
  }

  private fun tone(): ByteArray {
    val access = Opcodes.ACC_PUBLIC or Opcodes.ACC_FINAL or Opcodes.ACC_ENUM
    val writer = writer("demo/Tone", access, "java/lang/Enum")
    writer.visitField(ENUM_CONSTANT, "LOUD", "Ldemo/Tone;", null, null).visitEnd()
    writer.visitField(ENUM_CONSTANT, "QUIET", "Ldemo/Tone;", null, null).visitEnd()
    return writer.toByteArray()
  }

  private fun noteBean(): ByteArray {
    val writer = writer("demo/NoteBean", Opcodes.ACC_PUBLIC)
    val key = writer.visitField(Opcodes.ACC_PUBLIC, "key", "Ljava/lang/String;", null, null)
    key.visitAnnotation("Lcom/intellij/util/xmlb/annotations/Attribute;", true).visitEnd()
    key.visitAnnotation("Lcom/intellij/openapi/extensions/RequiredElement;", true).visitEnd()
    val tone = writer.visitField(Opcodes.ACC_PUBLIC, "myTone", "Ldemo/Tone;", null, null)
    val named = tone.visitAnnotation("Lcom/intellij/util/xmlb/annotations/Attribute;", true)
    named.visit("value", "tone")
    named.visitEnd()
    val body = writer.visitField(Opcodes.ACC_PUBLIC, "body", "Ljava/lang/String;", null, null)
    body.visitAnnotation("Lcom/intellij/util/xmlb/annotations/Tag;", true).visitEnd()
    writer.visitField(Opcodes.ACC_PUBLIC, "unbound", "Z", null, null).visitEnd()
    writer.visitField(Opcodes.ACC_PRIVATE, "isLoud", "Z", null, null).visitEnd()
    val holder = Opcodes.ACC_PUBLIC or Opcodes.ACC_STATIC
    val kotlinProperty = writer.visitMethod(holder, "isLoud\$annotations", "()V", null, null)
    kotlinProperty.visitAnnotation("Lcom/intellij/util/xmlb/annotations/Attribute;", true).visitEnd()
    return writer.toByteArray()
  }

  private fun runnerBean(): ByteArray {
    val writer = writer("demo/RunnerBean", Opcodes.ACC_PUBLIC)
    val field = writer.visitField(Opcodes.ACC_PUBLIC, "implementationClass", "Ljava/lang/String;", null, null)
    field.visitAnnotation("Lcom/intellij/util/xmlb/annotations/Attribute;", true).visitEnd()
    return writer.toByteArray()
  }

  private fun topics(): ByteArray {
    val writer = writer("demo/Topics", Opcodes.ACC_PUBLIC)
    val descriptor = "Lcom/intellij/util/messages/Topic;"
    val signature = "Lcom/intellij/util/messages/Topic<Ldemo/Listener;>;"
    val field = writer.visitField(CONSTANT, "TOPIC", descriptor, signature, null)
    field.visitAnnotation("Lcom/intellij/util/messages/Topic\$ProjectLevel;", false).visitEnd()
    return writer.toByteArray()
  }

  private val PLATFORM_XML =
    """
    <idea-plugin xmlns:xi="http://www.w3.org/2001/XInclude">
      <id>com.intellij</id>
      <xi:include href="/idea/Included.xml"/>
      <extensionPoints>
        <extensionPoint name="greeter" interface="demo.Greeter" dynamic="true"/>
        <extensionPoint name="base" interface="demo.Base" area="IDEA_PROJECT"/>
        <extensionPoint name="note" beanClass="demo.NoteBean" dynamic="true"/>
        <extensionPoint name="runner" beanClass="demo.RunnerBean" dynamic="true">
          <with attribute="implementationClass" implements="demo.Greeter"/>
        </extensionPoint>
      </extensionPoints>
      <extensions defaultExtensionNs="com.intellij">
        <note key="a" tone="LOUD"/>
        <note key="a" tone="LOUD"/>
        <note key="b"/>
        <seen target="demo.Base"/>
      </extensions>
      <projectListeners>
        <listener topic="demo.Listener" class="demo.Impl"/>
      </projectListeners>
    </idea-plugin>
    """.trimIndent()

  private val INCLUDED_XML =
    """
    <idea-plugin>
      <extensionPoints>
        <extensionPoint qualifiedName="com.intellij.seen" beanClass="demo.RunnerBean"/>
      </extensionPoints>
    </idea-plugin>
    """.trimIndent()

  private val PLUGIN_XML =
    """
    <idea-plugin>
      <id>org.extra</id>
      <content>
        <module name="extra.core"><![CDATA[<idea-plugin>
          <extensionPoints>
            <extensionPoint name="inner" interface="demo.Missing" dynamic="true"/>
          </extensionPoints>
        </idea-plugin>]]></module>
      </content>
    </idea-plugin>
    """.trimIndent()
}
