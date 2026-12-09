package com.avi12.intellijsvelte.metadata.model

import com.avi12.intellijsvelte.metadata.FixtureIde
import com.avi12.intellijsvelte.metadata.classes.collect.RootClasses
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path

class ModelBuilderTest {
  private fun point(name: String): ExtensionPoint = model.extensionPoints.single { it.name == name }

  @Test
  fun `reads the build number and every declared point, sorted`() {
    assertEquals(FixtureIde.BUILD, model.build)
    val expected =
      listOf(
        "com.intellij.base",
        "com.intellij.greeter",
        "com.intellij.note",
        "com.intellij.runner",
        "com.intellij.seen",
        "org.extra.inner"
      )
    assertEquals(expected, model.extensionPoints.map { it.name })
  }

  @Test
  fun `tells an interface from an abstract class and a missing class`() {
    assertEquals(Words.KIND_INTERFACE, point("com.intellij.greeter").kind)
    assertEquals(listOf("experimental"), point("com.intellij.greeter").apiStatus)
    assertEquals(Words.KIND_ABSTRACT_CLASS, point("com.intellij.base").kind)
    assertEquals(Words.AREA_PROJECT, point("com.intellij.base").area)
    assertEquals(false, point("com.intellij.base").isDynamic)
    assertEquals(Words.KIND_UNKNOWN, point("org.extra.inner").kind)
    assertEquals("org.extra", point("org.extra.inner").declaringPlugin)
  }

  @Test
  fun `reads the attributes of a bean with names, types, required-ness and enum values`() {
    val note = point("com.intellij.note")
    assertEquals(Words.KIND_BEAN, note.kind)
    assertEquals("demo.NoteBean", note.beanClass)
    assertEquals(2, note.uses)
    val expected =
      listOf(
        BeanAttribute("body", Words.VIA_TAG, Words.TYPE_STRING, "java.lang.String", false, null, null),
        BeanAttribute("isLoud", Words.VIA_ATTRIBUTE, Words.TYPE_BOOLEAN, "boolean", false, null, null),
        BeanAttribute("key", Words.VIA_ATTRIBUTE, Words.TYPE_STRING, "java.lang.String", true, null, null),
        BeanAttribute("tone", Words.VIA_ATTRIBUTE, Words.TYPE_ENUM, "demo.Tone", false, listOf("LOUD", "QUIET"), null)
      )
    assertEquals(expected, note.attributes)
  }

  @Test
  fun `marks an attribute that names a class, declared or seen in use`() {
    val declared = point("com.intellij.runner").attributes.single()
    assertEquals(Words.TYPE_CLASS, declared.type)
    assertEquals("demo.Greeter", declared.implements)
    val seen = point("com.intellij.seen").attributes.map { it.name to it.type }
    assertEquals(listOf("implementationClass" to Words.TYPE_STRING, "target" to Words.TYPE_CLASS), seen)
  }

  @Test
  fun `joins a listener registration with its topic constant`() {
    val expected = ListenerTopic("demo.Listener", "demo.Topics", "TOPIC", Words.AREA_PROJECT, 1)
    assertEquals(listOf(expected), model.listenerTopics)
  }

  @Test
  fun `describes the reachable types and their visible members`() {
    val names = model.types.map { it.name }
    assertEquals(listOf("demo.Base", "demo.Greeter", "demo.Listener", "demo.NoteBean", "demo.RunnerBean"), names)
    val greeter = model.types.single { it.name == "demo.Greeter" }
    assertTrue(greeter.isKotlin)
    assertEquals(listOf("greet", "wait"), greeter.members.map { it.name })
    val greet = greeter.members.first()
    assertEquals("(Ljava/lang/String;I)Ldemo/Base;", greet.jvmDescriptor)
    assertEquals(
      listOf(Parameter("name", "java.lang.String", false), Parameter("times", "int", null)),
      greet.parameters
    )
    assertEquals("demo.Base", greet.returnType)
    assertEquals(true, greet.isReturnNullable)
    assertTrue(greet.isAbstract)
    assertTrue(greeter.members.last().isSuspend)
    assertNull(greet.signature)
  }

  @Test
  fun `adds the curated root classes that exist and skips the ones the IDE lacks`() {
    val withRoots = ModelBuilder.build(home, 1, listOf("demo.Tone", "demo.Missing"))
    assertTrue("demo.Tone" in withRoots.types.map { it.name })
    assertTrue("demo.Missing" !in withRoots.types.map { it.name })
  }

  @Test
  fun `reads the curated list without comments or blanks and names the entry points`() {
    assertEquals(listOf("a.B", "c.D"), RootClasses.parse("# note\n\n a.B \nc.D\na.B\n"))
    assertTrue("com.intellij.openapi.roots.ProjectRootManager" in RootClasses.curated)
    assertTrue("com.intellij.openapi.application.ApplicationManager" in RootClasses.curated)
  }

  @Test
  fun `writes the same text for the same IDE, one entity a line`() {
    val text = ModelJson.write(model)
    assertEquals(text, ModelJson.write(ModelBuilder.build(home, 1)))
    assertTrue(
      text.startsWith("{\n\"schemaVersion\":2,\n\"build\":\"XX-1.2.3\",\n\"depth\":1,\n\"extensionPoints\":[\n")
    )
    val line = text.lines().single { it.contains("\"com.intellij.base\"") }
    val expected =
      """{"name":"com.intellij.base","area":"project","isDynamic":false,"declaringPlugin":"com.intellij",""" +
        """"kind":"abstractClass","baseType":"demo.Base","attributes":[],"apiStatus":[],"uses":0},"""
    assertEquals(expected, line)
  }

  companion object {
    @TempDir
    @JvmStatic
    lateinit var home: Path
    private lateinit var model: Model

    @BeforeAll
    @JvmStatic
    fun buildModel() {
      FixtureIde.create(home)
      model = ModelBuilder.build(home, 1)
    }
  }
}
